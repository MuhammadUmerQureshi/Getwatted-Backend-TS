/**
 * Service layer for the drivers module.
 *
 * @remarks
 * Owns all business logic for the driver resource: tenant scoping, the
 * driver-self-access rule, the cross-table "group must belong to
 * driver's company" invariant on update, and translating Postgres
 * error codes into the project's domain error hierarchy.
 *
 * Drivers inherit their tenant from the joined `user_company_id` on
 * `users`, not from a column on `drivers` itself. Scoping is therefore
 * a three-way decision:
 *
 * - `super_admin` → unrestricted.
 * - `driver` → can read / mutate only their **own** driver row
 *   (matched on `driver_user_id === sub`); the row's tenant is
 *   irrelevant.
 * - everyone else → matched on the row's `user_company_id` against the
 *   caller's `company_id`.
 *
 * The drivers module exposes only GET / PUT / DELETE; insertion is
 * handled by the users-module Keycloak saga when a user is provisioned
 * with the `driver` role. As a result there is no `create` path on
 * this service.
 *
 * Foreign-key violations on UPDATE (when `driver_group_id` references
 * a non-existent group) are reachable but the service pre-checks the
 * common case via {@link DriversService.assertGroupBelongsToCompany}
 * so the FK fallback is exercised only for race conditions; the
 * remaining error path is logged and re-thrown unchanged.
 *
 * Controllers delegate to a fresh {@link DriversService} instance per
 * request, constructed with the request-scoped `pg.Pool` so the
 * underlying repository inherits the same connection pool.
 *
 * @packageDocumentation
 */

import type { Pool } from 'pg';
import { DriversRepository } from './drivers.repository.js';
import type { Driver, UpdateDriver } from './drivers.types.js';
import type { JwtPayload } from '../../types/jwt.types.js';
import { NotFoundError, ForbiddenError, BadRequestError } from '../../errors/http-errors.js';
import { mapDbError } from '../../errors/db-error-mapper.js';
import { createLogger } from '../../logger/index.js';

/**
 * Module-scoped logger. Tagging entries with `drivers.service` makes
 * it easy to grep driver-related failures out of the aggregated log
 * stream.
 */
const log = createLogger('drivers.service');

/**
 * Business logic for the driver resource.
 *
 * @remarks
 * Stateless aside from its bound {@link DriversRepository}; safe to
 * instantiate per request. All write methods translate database-level
 * errors into the project's HTTP error hierarchy so controllers can
 * rely on consistent error semantics.
 */
export class DriversService {
    private readonly repo: DriversRepository;

    /**
     * @param pool - Request-scoped Postgres pool, normally `request.server.db`.
     */
    constructor(pool: Pool) {
        this.repo = new DriversRepository(pool);
    }

    /**
     * List drivers visible to the caller.
     *
     * @param caller - The authenticated user (from `request.user`).
     * @returns Every driver for super-admins; the tenant's drivers for
     *          everyone else.
     *
     * @throws {@link ForbiddenError} When a non-super-admin caller has
     *         no `company_id` claim and therefore no tenant to scope
     *         by.
     *
     * @remarks
     * `driver`-role callers receive the full tenant list here too —
     * the per-row self-access rule is enforced on the single-row
     * paths (`getById`, `update`, `delete`). A driver listing all
     * drivers in their tenant is consistent with how the rest of the
     * system surfaces tenant data; if the role grant restricts
     * `driver:read` to drivers themselves, the underlying permission
     * gate handles that distinction at the route layer.
     */
    async getAll(caller: JwtPayload): Promise<Driver[]> {
        if (caller.user_role === 'super_admin') return this.repo.findAll();
        if (caller.company_id === undefined) throw new ForbiddenError('No company assigned');
        return this.repo.findByCompanyId(caller.company_id);
    }

    /**
     * Look up a single driver by id.
     *
     * @param id - `driver_id` requested in the URL.
     * @param caller - The authenticated user (from `request.user`).
     * @returns The matching {@link Driver}.
     *
     * @throws {@link NotFoundError} When the row does not exist.
     * @throws {@link ForbiddenError} When the caller is a driver and
     *         the row is not theirs, or when a non-driver
     *         non-super-admin tries to read a row from another tenant.
     */
    async getById(id: number, caller: JwtPayload): Promise<Driver> {
        const driver = await this.repo.findById(id);
        if (!driver) throw new NotFoundError(`Driver ${id} not found`);
        this.enforceScope(driver, caller);
        return driver;
    }

    /**
     * Apply a partial update to a driver row.
     *
     * @param id - `driver_id` of the row to update.
     * @param body - Subset of {@link UpdateDriver} fields to write.
     * @param caller - The authenticated user (from `request.user`).
     * @returns The updated {@link Driver} row, or — when `body` is
     *          empty — the existing row unchanged.
     *
     * @throws {@link NotFoundError} When the row does not exist before
     *         or after the update, or when the supplied
     *         `driver_group_id` does not exist (caught by the
     *         pre-check).
     * @throws {@link ForbiddenError} When the caller cannot mutate the
     *         target row (cross-tenant, or driver touching someone
     *         else's row).
     * @throws {@link BadRequestError} When the supplied
     *         `driver_group_id` belongs to a different company than
     *         the driver.
     *
     * @remarks
     * The group-belongs-to-company check is skipped when
     * `user_company_id` is `null` (which can happen for legacy rows
     * where the user has not been assigned to a tenant) — there is no
     * tenant to compare against, so the database FK constraint is the
     * only remaining guard.
     */
    async update(id: number, body: UpdateDriver, caller: JwtPayload): Promise<Driver> {
        const existing = await this.repo.findById(id);
        if (!existing) throw new NotFoundError(`Driver ${id} not found`);
        this.enforceScope(existing, caller);

        if (body.driver_group_id != null) {
            const companyId = existing.user_company_id;
            if (companyId !== null) {
                await this.assertGroupBelongsToCompany(body.driver_group_id, companyId);
            }
        }

        if (Object.keys(body).length === 0) return existing;

        let updated: Driver | null;
        try {
            updated = await this.repo.update(id, body);
        } catch (err: unknown) {
            log.error({ err }, 'Failed to update driver');
            mapDbError(err, {
                resource: 'Driver',
                notFound: { foreignKey: 'Driver group not found' },
            });
        }
        if (!updated) throw new NotFoundError(`Driver ${id} not found`);
        return updated;
    }

    /**
     * Delete a driver row.
     *
     * @param id - `driver_id` of the row to remove.
     * @param caller - The authenticated user (from `request.user`).
     * @returns Resolves with no value on success.
     *
     * @throws {@link NotFoundError} When no row matched the supplied id.
     * @throws {@link ForbiddenError} When the caller cannot mutate the
     *         target row.
     * @throws {@link ConflictError} When dependent rows (e.g. charging
     *         sessions) still reference the driver. Translation
     *         handled by {@link mapDbError} (Postgres foreign-key
     *         violation `23503`); the caller must reassign or remove
     *         those rows first.
     */
    async delete(id: number, caller: JwtPayload): Promise<void> {
        const existing = await this.repo.findById(id);
        if (!existing) throw new NotFoundError(`Driver ${id} not found`);
        this.enforceScope(existing, caller);

        let deleted: boolean;
        try {
            deleted = await this.repo.delete(id);
        } catch (err: unknown) {
            log.error({ err }, 'Failed to delete driver');
            mapDbError(err, {
                resource: 'Driver',
                conflict: { foreignKey: 'Driver has associated records and cannot be deleted' },
            });
        }
        if (!deleted) throw new NotFoundError(`Driver ${id} not found`);
    }

    /**
     * Combined tenant-scope + driver-self-access guard.
     *
     * @param target - The driver row the caller is trying to act on.
     * @param caller - The authenticated user (from `request.user`).
     *
     * @throws {@link ForbiddenError} When the caller is a driver and
     *         the row is not theirs, or when the caller is a
     *         non-driver non-super-admin and the row's
     *         `user_company_id` does not match the caller's
     *         `company_id`.
     *
     * @remarks
     * A driver-role caller is locked to their own row regardless of
     * tenant; everyone else is matched on the row's tenant. The two
     * branches are mutually exclusive and the second is intentionally
     * unguarded for the `driver` role — drivers fall through to the
     * first branch.
     */
    private enforceScope(target: Driver, caller: JwtPayload): void {
        if (caller.user_role === 'super_admin') return;
        if (caller.user_role === 'driver' && target.driver_user_id !== caller.sub) {
            throw new ForbiddenError('Access denied to this driver');
        }
        if (caller.user_role !== 'driver' && target.user_company_id !== caller.company_id) {
            throw new ForbiddenError('Access denied to this driver');
        }
    }

    /**
     * Cross-table invariant guard: the chosen `driver_group_id` must
     * belong to the driver's company.
     *
     * @param groupId - The `drivers_group_id` from the request body.
     * @param companyId - The driver's `user_company_id`.
     *
     * @throws {@link NotFoundError} When the group does not exist.
     * @throws {@link BadRequestError} When the group belongs to a
     *         different company than the driver.
     */
    private async assertGroupBelongsToCompany(groupId: number, companyId: number): Promise<void> {
        const groupCompanyId = await this.repo.findGroupCompanyId(groupId);
        if (groupCompanyId === null) throw new NotFoundError('Driver group not found');
        if (groupCompanyId !== companyId) throw new BadRequestError('Driver group does not belong to the specified company');
    }
}
