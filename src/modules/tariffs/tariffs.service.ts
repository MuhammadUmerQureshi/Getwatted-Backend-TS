/**
 * Service layer for the tariffs module.
 *
 * @remarks
 * Owns all business logic for the tariff resource: tenant-scoping rules,
 * mapping repository return values into HTTP errors, and translating
 * Postgres error codes (unique violation, foreign-key violation) into
 * the service's domain error hierarchy.
 *
 * Controllers delegate to a fresh {@link TariffsService} instance per
 * request, constructed with the request-scoped `pg.Pool` so the
 * underlying repository inherits the same connection pool.
 *
 * @packageDocumentation
 */

import type { Pool } from 'pg';
import { TariffsRepository } from './tariffs.repository.js';
import type { Tariff, CreateTariff, UpdateTariff } from './tariffs.types.js';
import type { JwtPayload } from '../../types/jwt.types.js';
import { NotFoundError, ForbiddenError, BadRequestError } from '../../errors/http-errors.js';
import { mapDbError } from '../../errors/db-error-mapper.js';
import { createLogger } from '../../logger/index.js';

/**
 * Module-scoped logger. Tagging entries with `tariffs.service` makes it
 * easy to grep tariff-related failures out of the aggregated log stream.
 */
const log = createLogger('tariffs.service');

/**
 * Business logic for the tariff resource.
 *
 * @remarks
 * Stateless aside from its bound {@link TariffsRepository}; safe to
 * instantiate per request. All mutation methods translate database-level
 * errors into the project's HTTP error hierarchy so controllers can rely
 * on consistent error semantics.
 */
export class TariffsService {
    private readonly repo: TariffsRepository;

    /**
     * @param pool - Request-scoped Postgres pool, normally `request.server.db`.
     */
    constructor(pool: Pool) {
        this.repo = new TariffsRepository(pool);
    }

    /**
     * List tariffs visible to the caller.
     *
     * @param user - Decoded JWT payload of the authenticated caller.
     * @returns Every tariff for `super_admin`; otherwise only the
     *          tariffs belonging to the caller's tenant.
     *
     * @throws {@link ForbiddenError} When a non-`super_admin` caller has
     *         no `company_id` claim — they are authenticated but not
     *         scoped to any tenant, so they cannot see anything.
     */
    async getAll(user: JwtPayload): Promise<Tariff[]> {
        if (user.user_role === 'super_admin') return this.repo.findAll();
        if (user.company_id === undefined) throw new ForbiddenError('No company assigned');
        return this.repo.findByCompanyId(user.company_id);
    }

    /**
     * Look up a single tariff by id, enforcing tenant scoping.
     *
     * @param id - `tariffs_id` requested in the URL.
     * @param user - Decoded JWT payload of the authenticated caller.
     * @returns The matching {@link Tariff}.
     *
     * @throws {@link NotFoundError} When the row does not exist.
     * @throws {@link ForbiddenError} When the caller is not `super_admin`
     *         and the tariff belongs to a different tenant.
     *
     * @remarks
     * Unlike companies, scoping cannot be checked before the database
     * lookup because the tariff's owning company is stored on the row,
     * not encoded in the URL. The lookup happens first, then scope
     * enforcement uses the row's `tariffs_company_id`.
     */
    async getById(id: number, user: JwtPayload): Promise<Tariff> {
        const tariff = await this.repo.findById(id);
        if (!tariff) throw new NotFoundError(`Tariff ${id} not found`);
        this.enforceScope(tariff.tariffs_company_id, user);
        return tariff;
    }

    /**
     * Create a new tariff.
     *
     * @param body - Validated {@link CreateTariff} payload.
     * @param user - Decoded JWT payload of the authenticated caller.
     * @returns The freshly inserted {@link Tariff}, including
     *          database-assigned fields.
     *
     * @throws {@link BadRequestError} When `super_admin` omits
     *         `tariffs_company_id` — without it the service has no way
     *         to assign the new tariff to a tenant.
     * @throws {@link ConflictError} When a tariff with the same name
     *         already exists in the target company. Translation handled
     *         by {@link mapDbError} (Postgres unique violation `23505`).
     * @throws {@link ConflictError} When the supplied `tariffs_company_id`
     *         does not exist (Postgres foreign-key violation `23503`).
     */
    async create(body: CreateTariff, user: JwtPayload): Promise<Tariff> {
        let companyId: number;
        if (user.user_role === 'super_admin') {
            if (body.tariffs_company_id == null) throw new BadRequestError('tariffs_company_id is required for super_admin');
            companyId = body.tariffs_company_id;
        } else {
            companyId = user.company_id!;
        }

        try {
            return await this.repo.create(companyId, body);
        } catch (err: unknown) {
            log.error({ err }, 'Failed to create tariff');
            mapDbError(err, {
                resource: 'Tariff',
                conflict: {
                    unique: `Tariff '${body.tariffs_name}' already exists in this company`,
                    foreignKey: 'Referenced company does not exist',
                },
            });
        }
    }

    /**
     * Apply a partial update to an existing tariff.
     *
     * @param id - `tariffs_id` of the row to update.
     * @param body - Subset of {@link UpdateTariff} fields to write.
     * @param user - Decoded JWT payload of the authenticated caller.
     * @returns The updated {@link Tariff} row, or — when `body` is
     *          empty after stripping — the existing row unchanged.
     *
     * @throws {@link NotFoundError} When the row does not exist before or
     *         after the update (the second check guards against a delete
     *         racing the update).
     * @throws {@link ForbiddenError} When the caller is not `super_admin`
     *         and the tariff belongs to a different tenant.
     * @throws {@link ConflictError} When the new name collides with
     *         another tariff in the same company. Translation handled by
     *         {@link mapDbError} (Postgres unique violation `23505`).
     *
     * @remarks
     * `tariffs_company_id` is silently stripped from `body` for
     * non-`super_admin` callers — reassigning a tariff to another tenant
     * is a privileged operation that belongs to support flows, not the
     * standard PUT path.
     */
    async update(id: number, body: UpdateTariff, user: JwtPayload): Promise<Tariff> {
        const existing = await this.repo.findById(id);
        if (!existing) throw new NotFoundError(`Tariff ${id} not found`);
        this.enforceScope(existing.tariffs_company_id, user);

        if (user.user_role !== 'super_admin') {
            delete body.tariffs_company_id;
        }

        if (Object.keys(body).length === 0) return existing;

        let updated: Tariff | null;
        try {
            updated = await this.repo.update(id, body);
        } catch (err: unknown) {
            log.error({ err }, 'Failed to update tariff');
            mapDbError(err, {
                resource: 'Tariff',
                conflict: {
                    unique: `Tariff '${body.tariffs_name}' already exists in this company`,
                    foreignKey: 'Referenced company does not exist',
                },
            });
        }
        if (!updated) throw new NotFoundError(`Tariff ${id} not found`);
        return updated;
    }

    /**
     * Delete a tariff.
     *
     * @param id - `tariffs_id` of the row to remove.
     * @param user - Decoded JWT payload of the authenticated caller.
     * @returns Resolves with no value on success.
     *
     * @throws {@link NotFoundError} When no row matched the supplied id.
     * @throws {@link ForbiddenError} When the caller is not `super_admin`
     *         and the tariff belongs to a different tenant.
     * @throws {@link ConflictError} When dependent rows reference the
     *         tariff (typically a drivers group). Translation handled by
     *         {@link mapDbError} (Postgres foreign-key violation `23503`);
     *         the caller must remove those references first.
     */
    async delete(id: number, user: JwtPayload): Promise<void> {
        const existing = await this.repo.findById(id);
        if (!existing) throw new NotFoundError(`Tariff ${id} not found`);
        this.enforceScope(existing.tariffs_company_id, user);

        let deleted: boolean;
        try {
            deleted = await this.repo.delete(id);
        } catch (err: unknown) {
            log.error({ err }, 'Failed to delete tariff');
            mapDbError(err, {
                resource: 'Tariff',
                conflict: { foreignKey: 'Tariff is assigned to a drivers group and cannot be deleted' },
            });
        }
        if (!deleted) throw new NotFoundError(`Tariff ${id} not found`);
    }

    /**
     * Throw {@link ForbiddenError} unless the caller may act on a tariff
     * owned by `companyId`.
     *
     * @param companyId - The owning company of the target tariff.
     * @param user - Decoded JWT payload of the authenticated caller.
     *
     * @remarks
     * `super_admin` can touch any tariff. Every other role is restricted
     * to tariffs whose `tariffs_company_id` matches their own
     * `company_id` claim. Centralising the check here avoids drift
     * between the read and write paths.
     */
    private enforceScope(companyId: number, user: JwtPayload): void {
        if (user.user_role === 'super_admin') return;
        if (user.company_id !== companyId) throw new ForbiddenError('Access denied to this tariff');
    }
}