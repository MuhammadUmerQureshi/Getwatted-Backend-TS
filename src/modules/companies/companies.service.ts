/**
 * Service layer for the companies module.
 *
 * @remarks
 * Owns all business logic for the company resource: tenant-scoping rules,
 * mapping repository return values into HTTP errors, and translating
 * Postgres error codes (unique violation, foreign-key violation) into the
 * service's domain error hierarchy.
 *
 * Controllers delegate to a fresh {@link CompaniesService} instance per
 * request, constructed with the request-scoped `pg.Pool` so the
 * underlying repository inherits the same connection pool.
 *
 * @packageDocumentation
 */

import type { Pool } from 'pg';
import { CompaniesRepository } from './companies.repository.js';
import type { Company, CreateCompanyBody, UpdateCompanyBody } from './companies.types.js';
import type { JwtPayload } from '../../types/jwt.types.js';
import { NotFoundError, ConflictError, ForbiddenError } from '../../errors/http-errors.js';
import { createLogger } from '../../logger/index.js';

/**
 * Module-scoped logger. Tagging entries with `companies.service` makes it
 * easy to grep company-related failures out of the aggregated log stream.
 */
const log = createLogger('companies.service');

/**
 * Business logic for the company resource.
 *
 * @remarks
 * Stateless aside from its bound {@link CompaniesRepository}; safe to
 * instantiate per request. All mutation methods translate database-level
 * errors into the project's HTTP error hierarchy so controllers can rely
 * on consistent error semantics.
 */
export class CompaniesService {
    private readonly repo: CompaniesRepository;

    /**
     * @param pool - Request-scoped Postgres pool, normally `request.server.db`.
     */
    constructor(pool: Pool) {
        this.repo = new CompaniesRepository(pool);
    }

    /**
     * List companies visible to the caller.
     *
     * @param user - Decoded JWT payload of the authenticated caller.
     * @returns Every company for `super_admin`; otherwise the single
     *          company the caller is assigned to (or an empty array if it
     *          no longer exists).
     *
     * @throws {@link ForbiddenError} When a non-`super_admin` caller has no
     *         `company_id` claim — they are authenticated but not scoped
     *         to any tenant, so they cannot see anything.
     */
    async getAll(user: JwtPayload): Promise<Company[]> {
        if (user.user_role === 'super_admin') return this.repo.findAll();
        if (user.company_id === undefined) throw new ForbiddenError('No company assigned');
        const company = await this.repo.findById(user.company_id);
        return company ? [company] : [];
    }

    /**
     * Look up a single company by id, enforcing tenant scoping.
     *
     * @param id - `company_id` requested in the URL.
     * @param user - Decoded JWT payload of the authenticated caller.
     * @returns The matching {@link Company}.
     *
     * @throws {@link ForbiddenError} When the caller is not `super_admin`
     *         and the requested id does not match their `company_id`
     *         claim. The check happens **before** the database lookup so
     *         we never leak existence information across tenants.
     * @throws {@link NotFoundError} When the row does not exist.
     */
    async getById(id: number, user: JwtPayload): Promise<Company> {
        this.enforceScope(id, user);
        const company = await this.repo.findById(id);
        if (!company) throw new NotFoundError(`Company ${id} not found`);
        return company;
    }

    /**
     * Create a new company.
     *
     * @param body - Validated {@link CreateCompanyBody} payload.
     * @returns The freshly inserted {@link Company}, including
     *          database-assigned fields.
     *
     * @remarks
     * No tenant-scoping check is performed here — the route is gated by
     * the `company:create` permission, which only `super_admin` holds in
     * the seeded role-permission map.
     *
     * @throws {@link ConflictError} When a company with the same
     *         `company_name` already exists (mapped from Postgres unique
     *         violation `23505`).
     * @throws Any other database error is logged and re-thrown to bubble
     *         up to the global error handler.
     */
    async create(body: CreateCompanyBody): Promise<Company> {
        try {
            return await this.repo.create(
                body.company_name,
                body.company_home_photo,
                body.company_brand_colour,
                body.company_brand_logo,
                body.company_brand_favicon
            );
        } catch (err: unknown) {
            if (isUniqueViolation(err)) throw new ConflictError(`Company '${body.company_name}' already exists`);
            log.error({ err }, 'Failed to create company');
            throw err;
        }
    }

    /**
     * Apply a partial update to an existing company.
     *
     * @param id - `company_id` of the row to update.
     * @param body - Subset of {@link UpdateCompanyBody} fields to write.
     * @param user - Decoded JWT payload of the authenticated caller.
     * @returns The updated {@link Company} row, or — when `body` is empty
     *          — the existing row unchanged.
     *
     * @throws {@link ForbiddenError} When the caller is not `super_admin`
     *         and the target id does not match their `company_id`.
     * @throws {@link NotFoundError} When the row does not exist before or
     *         after the update (the second check guards against a delete
     *         racing the update).
     * @throws {@link ConflictError} When the new `company_name` collides
     *         with an existing row (Postgres unique violation `23505`).
     */
    async update(id: number, body: UpdateCompanyBody, user: JwtPayload): Promise<Company> {
        this.enforceScope(id, user);
        const existing = await this.repo.findById(id);
        if (!existing) throw new NotFoundError(`Company ${id} not found`);

        if (Object.keys(body).length === 0) return existing;

        let updated: Company | null;
        try {
            updated = await this.repo.update(id, body);
        } catch (err: unknown) {
            if (isUniqueViolation(err)) throw new ConflictError(`Company name '${body.company_name}' already exists`);
            log.error({ err }, 'Failed to update company');
            throw err;
        }
        if (!updated) throw new NotFoundError(`Company ${id} not found`);
        return updated;
    }

    /**
     * Delete a company.
     *
     * @param id - `company_id` of the row to remove.
     * @returns Resolves with no value on success.
     *
     * @remarks
     * No scoping check — like {@link CompaniesService.create}, the route
     * is gated by a permission only `super_admin` holds.
     *
     * @throws {@link NotFoundError} When no row matched the supplied id.
     * @throws {@link ConflictError} When dependent rows reference the
     *         company (Postgres foreign-key violation `23503`); the
     *         caller must remove those rows first.
     */
    async delete(id: number): Promise<void> {
        let deleted: boolean;
        try {
            deleted = await this.repo.delete(id);
        } catch (err: unknown) {
            if (isForeignKeyViolation(err)) throw new ConflictError('Company has users and cannot be deleted');
            log.error({ err }, 'Failed to delete company');
            throw err;
        }
        if (!deleted) throw new NotFoundError(`Company ${id} not found`);
    }

    /**
     * Throw {@link ForbiddenError} unless the caller may act on `companyId`.
     *
     * @param companyId - The target company id from the URL.
     * @param user - Decoded JWT payload of the authenticated caller.
     *
     * @remarks
     * `super_admin` can touch any company. Every other role is restricted
     * to the `company_id` recorded in their JWT. Centralising the check
     * here avoids drift between the read and write paths.
     */
    private enforceScope(companyId: number, user: JwtPayload): void {
        if (user.user_role === 'super_admin') return;
        if (user.company_id !== companyId) throw new ForbiddenError('Access denied to this company');
    }
}

/**
 * Detect a Postgres unique-constraint violation.
 *
 * @param err - The unknown error caught from a repository call.
 * @returns `true` when `err.code === '23505'`, the
 *          {@link https://www.postgresql.org/docs/current/errcodes-appendix.html | SQLSTATE} for unique violation.
 */
function isUniqueViolation(err: unknown): boolean {
    return typeof err === 'object' && err !== null && (err as { code?: string }).code === '23505';
}

/**
 * Detect a Postgres foreign-key violation.
 *
 * @param err - The unknown error caught from a repository call.
 * @returns `true` when `err.code === '23503'`, the
 *          {@link https://www.postgresql.org/docs/current/errcodes-appendix.html | SQLSTATE} for foreign-key violation.
 */
function isForeignKeyViolation(err: unknown): boolean {
    return typeof err === 'object' && err !== null && (err as { code?: string }).code === '23503';
}