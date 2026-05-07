/**
 * Service layer for the chargers module.
 *
 * @remarks
 * Owns all business logic for the charger resource: tenant scoping,
 * the composite-key lookup pattern, and translating Postgres error
 * codes into the project's domain error hierarchy.
 *
 * Chargers have a composite primary key
 * `(charger_id, charger_company_id, charger_site_id)`. Routes accept
 * `:site_id/:charger_id`, and the company portion of the key is
 * resolved server-side from the caller's JWT (or, for super-admins,
 * looked up from the row via {@link ChargersRepository.findByIdNoCompany}).
 *
 * Live-state fields (`charger_is_online`, `charger_last_conn`,
 * `charger_last_disconn`, `charger_last_heartbeat`,
 * `charger_firmware_version`) are written by the OCPP-J gateway, not
 * by this service.
 *
 * Foreign-key violations on `INSERT` (when `charger_site_id` or
 * `charger_company_id` references a non-existent row) are surfaced
 * as **404 Not Found** via {@link mapDbError}'s `notFound.foreignKey`.
 * On `DELETE`, the same SQLSTATE means "this charger still has
 * connectors or sessions" and is surfaced as **409 Conflict**.
 *
 * Controllers delegate to a fresh {@link ChargersService} instance
 * per request, constructed with the request-scoped `pg.Pool` so the
 * underlying repository inherits the same connection pool.
 *
 * @packageDocumentation
 */

import type { Pool } from 'pg';
import { ChargersRepository } from './chargers.repository.js';
import type { Charger, CreateCharger, UpdateCharger } from './chargers.types.js';
import type { JwtPayload } from '../../types/jwt.types.js';
import { NotFoundError, ForbiddenError, BadRequestError } from '../../errors/http-errors.js';
import { mapDbError } from '../../errors/db-error-mapper.js';
import { createLogger } from '../../logger/index.js';

/**
 * Module-scoped logger.
 */
const log = createLogger('chargers.service');

/**
 * Business logic for the charger resource.
 */
export class ChargersService {
    private readonly repo: ChargersRepository;

    /**
     * @param pool - Request-scoped Postgres pool, normally `request.server.db`.
     */
    constructor(pool: Pool) {
        this.repo = new ChargersRepository(pool);
    }

    /**
     * List chargers visible to the caller.
     *
     * @param caller - The authenticated user (from `request.user`).
     * @returns Every charger for super-admins; the tenant's chargers
     *          for everyone else.
     *
     * @throws {@link ForbiddenError} When a non-super-admin caller has
     *         no `company_id` claim.
     */
    async getAll(caller: JwtPayload): Promise<Charger[]> {
        if (caller.user_role === 'super_admin') return this.repo.findAll();
        if (caller.company_id === undefined) throw new ForbiddenError('No company assigned');
        return this.repo.findByCompanyId(caller.company_id);
    }

    /**
     * Look up a single charger by its composite key.
     *
     * @param siteId - `charger_site_id` from the URL.
     * @param chargerId - `charger_id` from the URL.
     * @param caller - The authenticated user (from `request.user`).
     * @returns The matching {@link Charger}.
     *
     * @throws {@link NotFoundError} When no row matches the
     *         (site, charger, company) triple visible to the caller.
     * @throws {@link ForbiddenError} When a non-super-admin caller has
     *         no `company_id`, or when the resolved row belongs to a
     *         different tenant (defence in depth — the per-tenant
     *         lookup should already exclude it).
     *
     * @remarks
     * Super-admins use {@link ChargersRepository.findByIdNoCompany}
     * because they have no implicit tenant. Other roles use
     * {@link ChargersRepository.findById} with their JWT
     * `company_id`, which means a cross-tenant id lookup transparently
     * returns null and surfaces as a clean 404 (no existence
     * disclosure).
     */
    async getById(siteId: number, chargerId: number, caller: JwtPayload): Promise<Charger> {
        let charger: Charger | null;
        if (caller.user_role === 'super_admin') {
            charger = await this.repo.findByIdNoCompany(siteId, chargerId);
        } else {
            if (caller.company_id === undefined) throw new ForbiddenError('No company assigned');
            charger = await this.repo.findById(siteId, chargerId, caller.company_id);
        }
        if (!charger) throw new NotFoundError(`Charger ${chargerId} not found`);
        this.enforceScope(charger, caller);
        return charger;
    }

    /**
     * Create a new charger.
     *
     * @param body - Validated {@link CreateCharger} payload.
     * @param caller - The authenticated user (from `request.user`).
     * @returns The freshly inserted {@link Charger}.
     *
     * @throws {@link BadRequestError} When a super-admin caller omits
     *         `charger_company_id`.
     * @throws {@link ForbiddenError} When a non-super-admin caller has
     *         no `company_id` claim.
     * @throws {@link NotFoundError} When the supplied `charger_site_id`
     *         or `charger_company_id` does not exist (translated by
     *         {@link mapDbError} via `notFound.foreignKey`).
     * @throws {@link ConflictError} When a charger with the same
     *         composite key already exists, or when `charger_name`
     *         collides at the site.
     *
     * @remarks
     * For non-super-admin callers, the body's `charger_company_id`
     * is ignored and the caller's JWT `company_id` is used instead.
     * Super-admins must specify the target tenant explicitly.
     */
    async create(body: CreateCharger, caller: JwtPayload): Promise<Charger> {
        let companyId: number;
        if (caller.user_role === 'super_admin') {
            if (body.charger_company_id == null) throw new BadRequestError('charger_company_id is required for super_admin');
            companyId = body.charger_company_id;
        } else {
            if (caller.company_id === undefined) throw new ForbiddenError('No company assigned');
            companyId = caller.company_id;
        }

        try {
            return await this.repo.create(companyId, body);
        } catch (err: unknown) {
            log.error({ err }, 'Failed to create charger');
            mapDbError(err, {
                resource: 'Charger',
                conflict: { unique: 'A charger with this name already exists at this site' },
                notFound: { foreignKey: 'Referenced site or company not found' },
            });
        }
    }

    /**
     * Apply a partial update to an existing charger.
     *
     * @param siteId - `charger_site_id` from the URL.
     * @param chargerId - `charger_id` from the URL.
     * @param body - Subset of {@link UpdateCharger} fields to write.
     * @param caller - The authenticated user (from `request.user`).
     * @returns The updated {@link Charger} row, or — when `body` has
     *          no remaining fields after the super-admin strip — the
     *          existing row unchanged.
     *
     * @throws {@link NotFoundError} When the row does not exist before
     *         or after the update.
     * @throws {@link ForbiddenError} When the caller is scoped to a
     *         different tenant.
     * @throws {@link ConflictError} When renaming the charger collides
     *         with another charger at the same site.
     *
     * @remarks
     * For non-super-admin callers, `charger_company_id` is stripped
     * from the body **before** the SQL UPDATE so a manager or admin
     * cannot move a charger between tenants by tampering with the
     * body. The body parameter is mutated by this strip; callers
     * should not reuse it after the call.
     */
    async update(siteId: number, chargerId: number, body: UpdateCharger, caller: JwtPayload): Promise<Charger> {
        const existing = await this.getById(siteId, chargerId, caller);
        this.enforceScope(existing, caller);

        if (caller.user_role !== 'super_admin') {
            delete body.charger_company_id;
        }

        if (Object.keys(body).length === 0) return existing;

        let updated: Charger | null;
        try {
            const companyId = existing.charger_company_id;
            updated = await this.repo.update(siteId, chargerId, companyId, body);
        } catch (err: unknown) {
            log.error({ err }, 'Failed to update charger');
            mapDbError(err, {
                resource: 'Charger',
                conflict: { unique: 'A charger with this name already exists at this site' },
            });
        }
        if (!updated) throw new NotFoundError(`Charger ${chargerId} not found`);
        return updated;
    }

    /**
     * Delete a charger.
     *
     * @param siteId - `charger_site_id` from the URL.
     * @param chargerId - `charger_id` from the URL.
     * @param caller - The authenticated user (from `request.user`).
     *
     * @throws {@link NotFoundError} When no row matched the supplied composite key.
     * @throws {@link ForbiddenError} When the caller is scoped to a
     *         different tenant.
     * @throws {@link ConflictError} When dependent rows (connectors,
     *         charging sessions) still reference the charger.
     *         Translation handled by {@link mapDbError} (Postgres
     *         foreign-key violation `23503`).
     */
    async delete(siteId: number, chargerId: number, caller: JwtPayload): Promise<void> {
        const existing = await this.getById(siteId, chargerId, caller);
        this.enforceScope(existing, caller);

        let deleted: boolean;
        try {
            deleted = await this.repo.delete(siteId, chargerId, existing.charger_company_id);
        } catch (err: unknown) {
            log.error({ err }, 'Failed to delete charger');
            mapDbError(err, {
                resource: 'Charger',
                conflict: { foreignKey: 'Charger has connectors or sessions and cannot be deleted' },
            });
        }
        if (!deleted) throw new NotFoundError(`Charger ${chargerId} not found`);
    }

    /**
     * Tenant-scope guard.
     *
     * @param target - The charger row the caller is trying to act on.
     * @param caller - The authenticated user (from `request.user`).
     *
     * @throws {@link ForbiddenError} When the caller is not a
     *         `super_admin` and the row's `charger_company_id` does
     *         not match the caller's `company_id`.
     */
    private enforceScope(target: Charger, caller: JwtPayload): void {
        if (caller.user_role === 'super_admin') return;
        if (target.charger_company_id !== caller.company_id) throw new ForbiddenError('Access denied to this charger');
    }
}
