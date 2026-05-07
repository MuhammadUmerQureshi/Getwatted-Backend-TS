/**
 * Service layer for the drivers-groups module.
 *
 * @remarks
 * Owns all business logic for the driver-group resource: tenant
 * scoping, the cross-table "tariff must belong to the group's
 * company" invariant on the write paths, and translating Postgres
 * error codes into the project's domain error hierarchy.
 *
 * Driver groups are tenant-scoped via `drivers_group_company_id`; the
 * {@link DriverGroupsService.enforceScope} helper compares the row's
 * company against the caller's JWT `company_id` (with a `super_admin`
 * escape hatch), matching the shape used by the other tenant-scoped
 * modules.
 *
 * Foreign-key violations on `INSERT` / `UPDATE` (when
 * `drivers_group_company_id` or `drivers_group_tariff_id` references
 * a non-existent row) are surfaced as **404 Not Found** rather than
 * 409 — the natural reading is "the thing you pointed at doesn't
 * exist", not "this resource has dependents". On `DELETE`, the same
 * SQLSTATE means "this group still has drivers assigned" and is
 * surfaced as **409 Conflict**. Both cases are dispatched through
 * {@link mapDbError}.
 *
 * Controllers delegate to a fresh {@link DriverGroupsService} instance
 * per request, constructed with the request-scoped `pg.Pool` so the
 * underlying repository inherits the same connection pool.
 *
 * @packageDocumentation
 */

import type { Pool } from 'pg';
import { DriverGroupsRepository } from './drivers-groups.repository.js';
import type {
    DriverGroup,
    CreateDriverGroup,
    UpdateDriverGroup,
} from './drivers-groups.types.js';
import type { JwtPayload } from '../../types/jwt.types.js';
import { NotFoundError, ForbiddenError, BadRequestError } from '../../errors/http-errors.js';
import { mapDbError } from '../../errors/db-error-mapper.js';
import { createLogger } from '../../logger/index.js';

/**
 * Module-scoped logger.
 */
const log = createLogger('drivers-groups.service');

/**
 * Business logic for the driver-group resource.
 *
 * @remarks
 * Stateless aside from its bound {@link DriverGroupsRepository}; safe
 * to instantiate per request.
 */
export class DriverGroupsService {
    private readonly repo: DriverGroupsRepository;

    /**
     * @param pool - Request-scoped Postgres pool, normally `request.server.db`.
     */
    constructor(pool: Pool) {
        this.repo = new DriverGroupsRepository(pool);
    }

    /**
     * List driver groups visible to the caller.
     *
     * @param caller - The authenticated user (from `request.user`).
     * @returns Every group for super-admins; the tenant's groups for
     *          everyone else.
     *
     * @throws {@link ForbiddenError} When a non-super-admin caller has
     *         no `company_id` claim and therefore no tenant to scope by.
     */
    async getAll(caller: JwtPayload): Promise<DriverGroup[]> {
        if (caller.user_role === 'super_admin') return this.repo.findAll();
        if (caller.company_id === undefined) throw new ForbiddenError('No company assigned');
        return this.repo.findByCompanyId(caller.company_id);
    }

    /**
     * Look up a single driver group by id.
     *
     * @param id - `drivers_group_id` requested in the URL.
     * @param caller - The authenticated user (from `request.user`).
     * @returns The matching {@link DriverGroup}.
     *
     * @throws {@link NotFoundError} When the row does not exist.
     * @throws {@link ForbiddenError} When the caller is scoped to a
     *         different tenant.
     */
    async getById(id: number, caller: JwtPayload): Promise<DriverGroup> {
        const group = await this.repo.findById(id);
        if (!group) throw new NotFoundError(`Driver group ${id} not found`);
        this.enforceScope(group, caller);
        return group;
    }

    /**
     * Create a new driver group.
     *
     * @param body - Validated {@link CreateDriverGroup} payload.
     * @param caller - The authenticated user (from `request.user`).
     * @returns The freshly inserted {@link DriverGroup}.
     *
     * @throws {@link BadRequestError} When a super-admin caller omits
     *         `drivers_group_company_id`, or when the supplied
     *         `drivers_group_tariff_id` belongs to a different company.
     * @throws {@link NotFoundError} When the supplied
     *         `drivers_group_tariff_id` does not exist (caught by the
     *         pre-check), or when {@link mapDbError} translates a
     *         foreign-key violation against
     *         `drivers_group_company_id` to a 404.
     * @throws {@link ConflictError} When a group with the same
     *         `drivers_group_name` already exists in the chosen
     *         tenant.
     *
     * @remarks
     * For non-super-admin callers, the body's
     * `drivers_group_company_id` is ignored and the caller's JWT
     * `company_id` is used instead. This prevents cross-tenant
     * creation by tampering with the body.
     */
    async create(body: CreateDriverGroup, caller: JwtPayload): Promise<DriverGroup> {
        let companyId: number;
        if (caller.user_role === 'super_admin') {
            if (body.drivers_group_company_id == null) throw new BadRequestError('drivers_group_company_id is required for super_admin');
            companyId = body.drivers_group_company_id;
        } else {
            companyId = caller.company_id!;
        }

        if (body.drivers_group_tariff_id != null) {
            await this.assertTariffBelongsToCompany(body.drivers_group_tariff_id, companyId);
        }

        try {
            return await this.repo.create(companyId, body);
        } catch (err: unknown) {
            log.error({ err }, 'Failed to create driver group');
            mapDbError(err, {
                resource: 'Driver group',
                conflict: { unique: 'A driver group with this name already exists in this company' },
                notFound: { foreignKey: 'Referenced resource not found' },
            });
        }
    }

    /**
     * Apply a partial update to an existing driver group.
     *
     * @param id - `drivers_group_id` of the row to update.
     * @param body - Subset of {@link UpdateDriverGroup} fields to write.
     * @param caller - The authenticated user (from `request.user`).
     * @returns The updated {@link DriverGroup} row, or — when `body`
     *          has no remaining fields after the super-admin strip —
     *          the existing row unchanged.
     *
     * @throws {@link NotFoundError} When the row does not exist before
     *         or after the update.
     * @throws {@link ForbiddenError} When the caller is scoped to a
     *         different tenant.
     * @throws {@link ConflictError} When renaming the group collides
     *         with another group in the same tenant.
     * @throws {@link BadRequestError} When the supplied tariff
     *         belongs to a different company.
     *
     * @remarks
     * For non-super-admin callers, `drivers_group_company_id` is
     * stripped from the body **before** the SQL UPDATE so a manager
     * or admin cannot move a group between tenants by tampering with
     * the body. The body parameter is mutated by this strip; callers
     * should not reuse it after the call.
     */
    async update(id: number, body: UpdateDriverGroup, caller: JwtPayload): Promise<DriverGroup> {
        const existing = await this.repo.findById(id);
        if (!existing) throw new NotFoundError(`Driver group ${id} not found`);
        this.enforceScope(existing, caller);

        if (caller.user_role !== 'super_admin') {
            delete body.drivers_group_company_id;
        }

        if (body.drivers_group_tariff_id != null) {
            const effectiveCompanyId = body.drivers_group_company_id ?? existing.drivers_group_company_id;
            await this.assertTariffBelongsToCompany(body.drivers_group_tariff_id, effectiveCompanyId);
        }

        if (Object.keys(body).length === 0) return existing;

        let updated: DriverGroup | null;
        try {
            updated = await this.repo.update(id, body);
        } catch (err: unknown) {
            log.error({ err }, 'Failed to update driver group');
            mapDbError(err, {
                resource: 'Driver group',
                conflict: { unique: 'A driver group with this name already exists in this company' },
                notFound: { foreignKey: 'Referenced resource not found' },
            });
        }
        if (!updated) throw new NotFoundError(`Driver group ${id} not found`);
        return updated;
    }

    /**
     * Delete a driver group.
     *
     * @param id - `drivers_group_id` of the row to remove.
     * @param caller - The authenticated user (from `request.user`).
     * @returns Resolves with no value on success.
     *
     * @throws {@link NotFoundError} When no row matched the supplied id.
     * @throws {@link ForbiddenError} When the caller is scoped to a
     *         different tenant.
     * @throws {@link ConflictError} When dependent rows in `drivers`
     *         still reference the group. Translation handled by
     *         {@link mapDbError} (Postgres foreign-key violation
     *         `23503`); the caller must reassign or remove those
     *         drivers first.
     */
    async delete(id: number, caller: JwtPayload): Promise<void> {
        const existing = await this.repo.findById(id);
        if (!existing) throw new NotFoundError(`Driver group ${id} not found`);
        this.enforceScope(existing, caller);

        let deleted: boolean;
        try {
            deleted = await this.repo.delete(id);
        } catch (err: unknown) {
            log.error({ err }, 'Failed to delete driver group');
            mapDbError(err, {
                resource: 'Driver group',
                conflict: { foreignKey: 'Driver group has assigned drivers and cannot be deleted' },
            });
        }
        if (!deleted) throw new NotFoundError(`Driver group ${id} not found`);
    }

    /**
     * Tenant-scope guard.
     *
     * @param target - The driver-group row the caller is trying to act on.
     * @param caller - The authenticated user (from `request.user`).
     *
     * @throws {@link ForbiddenError} When the caller is not a
     *         `super_admin` and the row's `drivers_group_company_id`
     *         does not match the caller's `company_id`.
     */
    private enforceScope(target: DriverGroup, caller: JwtPayload): void {
        if (caller.user_role === 'super_admin') return;
        if (target.drivers_group_company_id !== caller.company_id) throw new ForbiddenError('Access denied to this driver group');
    }

    /**
     * Cross-table invariant guard: the chosen `drivers_group_tariff_id`
     * must belong to the same company as the group.
     *
     * @param tariffId - The `tariffs_id` from the request body.
     * @param companyId - The effective company id for the group after
     *                    super-admin / JWT-claim resolution.
     *
     * @throws {@link NotFoundError} When the tariff does not exist.
     * @throws {@link BadRequestError} When the tariff belongs to a
     *         different company than the group.
     */
    private async assertTariffBelongsToCompany(tariffId: number, companyId: number): Promise<void> {
        const tariffCompanyId = await this.repo.findTariffCompanyId(tariffId);
        if (tariffCompanyId === null) throw new NotFoundError('Tariff not found');
        if (tariffCompanyId !== companyId) throw new BadRequestError('Tariff does not belong to the specified company');
    }
}
