/**
 * Centralised translation of Postgres errors into the project's HTTP
 * error hierarchy.
 *
 * @remarks
 * Every service that performs writes against Postgres ends up needing
 * to translate the same handful of SQLSTATE codes into domain errors.
 * Rather than have each module repeat its own `is*Violation` helpers
 * and `if/else` chains, services call {@link mapDbError} from inside
 * their `catch` blocks and let this module own the mapping.
 *
 * @packageDocumentation
 */

import { ConflictError, NotFoundError } from './http-errors.js';

/**
 * Postgres SQLSTATE codes we explicitly translate.
 *
 * @see https://www.postgresql.org/docs/current/errcodes-appendix.html
 */
const PG_UNIQUE_VIOLATION = '23505';
const PG_FOREIGN_KEY_VIOLATION = '23503';

/**
 * Minimal shape of a `node-postgres` error — only the `code` field is
 * load-bearing for the mapping.
 */
interface PgError {
    code: string;
}

/**
 * Type guard for objects shaped like a `node-postgres` error.
 *
 * @param err - The unknown value caught from a repository call.
 * @returns `true` when `err` is an object exposing a string `code` field.
 */
export function isPgError(err: unknown): err is PgError {
    return (
        typeof err === 'object' &&
        err !== null &&
        typeof (err as { code?: unknown }).code === 'string'
    );
}

/**
 * Context passed to {@link mapDbError} so it can emit a meaningful
 * message without each caller writing its own switch.
 */
export interface DbErrorContext {
    /**
     * Human-readable resource name, e.g. `'Company'`. Used in the
     * fallback messages when no override is supplied.
     */
    resource: string;

    /**
     * Optional override messages for specific violation types. Useful
     * when the caller knows which field collided and can produce a more
     * helpful message than the generic fallback.
     */
    conflict?: {
        unique?: string;
        foreignKey?: string;
    };

    /**
     * Optional re-classification of a foreign-key violation as a
     * {@link NotFoundError} rather than the default
     * {@link ConflictError}. Use this on **insert** paths where an
     * unknown referenced id means "the thing you pointed at doesn't
     * exist" (404), as opposed to delete paths where an FK violation
     * means "this row is still referenced and can't be removed" (409).
     *
     * When `foreignKey` is set, a `23503` error throws a
     * {@link NotFoundError} with the supplied message; otherwise the
     * default `ConflictError` mapping applies.
     */
    notFound?: {
        foreignKey?: string;
    };
}

/**
 * Translate a Postgres error into the project's domain error hierarchy.
 *
 * @param err - The error caught from a repository call.
 * @param ctx - Caller-supplied context used to shape the error message.
 *
 * @remarks
 * Always throws — the `never` return type lets callers use this inside
 * a `catch` block without TypeScript complaining about missing returns.
 * Errors that are not Postgres errors, or whose `code` is not one of
 * the explicitly handled SQLSTATE values, are re-thrown unchanged so
 * the global error handler still sees them and returns `500`.
 *
 * @throws {@link ConflictError} For unique-violation (`23505`), and
 *         for foreign-key violation (`23503`) when
 *         `ctx.notFound.foreignKey` is not set.
 * @throws {@link NotFoundError} For foreign-key violation (`23503`)
 *         when `ctx.notFound.foreignKey` is set — used on insert paths
 *         where an unknown referenced id should surface as a 404.
 * @throws The original error for every other case.
 */
export function mapDbError(err: unknown, ctx: DbErrorContext): never {
    if (!isPgError(err)) throw err;

    switch (err.code) {
        case PG_UNIQUE_VIOLATION:
            throw new ConflictError(
                ctx.conflict?.unique ?? `${ctx.resource} already exists`
            );
        case PG_FOREIGN_KEY_VIOLATION:
            if (ctx.notFound?.foreignKey !== undefined) {
                throw new NotFoundError(ctx.notFound.foreignKey);
            }
            throw new ConflictError(
                ctx.conflict?.foreignKey ??
                    `${ctx.resource} has dependent rows and cannot be deleted`
            );
        default:
            throw err;
    }
}