/**
 * Service layer for the charging-sessions module.
 *
 * @remarks
 * Owns business logic for the session resource: tenant scoping, the
 * driver-self-access wrinkle on the read paths, the billing-field
 * super-admin-only strip on update, and translating Postgres error
 * codes into the project's domain error hierarchy.
 *
 * Sessions are tenant-scoped via `charging_session_company_id`. On
 * top of that, callers with `user_role === 'driver'` see only
 * sessions where `charging_session_driver_id` resolves to their own
 * driver profile (looked up by `driver_user_id` → `driver_id`).
 *
 * **Async tenant scoping**: unlike most other modules, scope checks
 * are async because the driver branch must hit the database to
 * resolve `caller.sub` to a `driver_id`. The
 * {@link ChargingSessionsService.enforceScope} helper is therefore
 * `Promise<void>`; callers must `await` it.
 *
 * On `INSERT`, foreign-key violations (when the supplied charger /
 * connector / site / company doesn't exist) are surfaced as
 * **404 Not Found** via {@link mapDbError}'s `notFound.foreignKey`.
 * On `UPDATE`, the same SQLSTATE means a re-pointed foreign key
 * (e.g. driver, tariff, discount) doesn't exist, so it is also
 * surfaced as 404. Sessions have no inbound dependents, so DELETE
 * does not need FK handling.
 *
 * @packageDocumentation
 */

import type { Pool } from 'pg';
import { ChargingSessionsRepository } from './charging-sessions.repository.js';
import type { ChargingSession, CreateChargingSession, UpdateChargingSession } from './charging-sessions.types.js';
import type { JwtPayload } from '../../types/jwt.types.js';
import { NotFoundError, ForbiddenError, BadRequestError } from '../../errors/http-errors.js';
import { mapDbError } from '../../errors/db-error-mapper.js';
import { createLogger } from '../../logger/index.js';

/**
 * Module-scoped logger.
 */
const log = createLogger('charging-sessions.service');

/**
 * Business logic for the charging-session resource.
 */
export class ChargingSessionsService {
    private readonly repo: ChargingSessionsRepository;

    /**
     * @param pool - Request-scoped Postgres pool, normally `request.server.db`.
     */
    constructor(pool: Pool) {
        this.repo = new ChargingSessionsRepository(pool);
    }

    /**
     * List sessions visible to the caller.
     *
     * @returns A role-filtered list: every session for super-admins;
     *          the caller's own sessions for drivers; the tenant's
     *          sessions for everyone else.
     *
     * @throws {@link ForbiddenError} When a non-super-admin caller has
     *         no `company_id` claim.
     * @throws {@link NotFoundError} When a `driver`-role caller has no
     *         driver profile in the database.
     */
    async getAll(caller: JwtPayload): Promise<ChargingSession[]> {
        if (caller.user_role === 'super_admin') return this.repo.findAll();
        if (caller.company_id === undefined) throw new ForbiddenError('No company assigned');
        if (caller.user_role === 'driver') {
            const driverId = await this.getDriverIdOrThrow(caller.sub);
            return this.repo.findByDriverId(driverId);
        }
        return this.repo.findByCompanyId(caller.company_id);
    }

    /**
     * Look up a single session by id.
     *
     * @throws {@link NotFoundError} When the row does not exist.
     * @throws {@link ForbiddenError} When the caller is scoped to a
     *         different tenant, or when a driver tries to read
     *         someone else's session.
     */
    async getById(id: number, caller: JwtPayload): Promise<ChargingSession> {
        const session = await this.repo.findById(id);
        if (!session) throw new NotFoundError(`Charging session ${id} not found`);
        await this.enforceScope(session, caller);
        return session;
    }

    /**
     * Create a new charging session.
     *
     * @throws {@link BadRequestError} When a super-admin caller omits
     *         `charging_session_company_id`.
     * @throws {@link ForbiddenError} When a non-super-admin caller has
     *         no `company_id` claim.
     * @throws {@link NotFoundError} When a referenced charger / connector /
     *         site / company / driver / tariff doesn't exist
     *         (translated by {@link mapDbError} via `notFound.foreignKey`).
     *
     * @remarks
     * For non-super-admin callers the body's
     * `charging_session_company_id` is ignored and the caller's JWT
     * `company_id` is used instead.
     */
    async create(body: CreateChargingSession, caller: JwtPayload): Promise<ChargingSession> {
        let companyId: number;
        if (caller.user_role === 'super_admin') {
            if (body.charging_session_company_id == null) throw new BadRequestError('charging_session_company_id is required for super_admin');
            companyId = body.charging_session_company_id;
        } else {
            if (caller.company_id === undefined) throw new ForbiddenError('No company assigned');
            companyId = caller.company_id;
        }

        try {
            return await this.repo.create(companyId, body);
        } catch (err: unknown) {
            log.error({ err }, 'Failed to create charging session');
            mapDbError(err, {
                resource: 'Charging session',
                notFound: { foreignKey: 'Referenced charger, connector, site, or company not found' },
            });
        }
    }

    /**
     * Apply a partial update to an existing session.
     *
     * @returns The updated row, or — when `body` has no remaining
     *          fields after the non-super-admin billing strip — the
     *          existing row unchanged.
     *
     * @throws {@link NotFoundError} When the row does not exist before
     *         or after the update, or when {@link mapDbError}
     *         translates a re-pointed FK to a 404.
     * @throws {@link ForbiddenError} When the caller cannot mutate the
     *         target row (cross-tenant, or driver touching someone
     *         else's session).
     *
     * @remarks
     * For non-super-admin callers, the billing-output fields
     * (`charging_session_tariff_id`, `_cost`, `_discount_id`,
     * `_payment_amount`, `_payment_status`) are stripped from the
     * body **before** the SQL UPDATE so a tenant admin cannot edit
     * charges after the fact. Drivers may update operational fields
     * on their own sessions but not billing fields. The body
     * parameter is mutated by this strip; callers should not reuse
     * it after the call.
     */
    async update(id: number, body: UpdateChargingSession, caller: JwtPayload): Promise<ChargingSession> {
        const existing = await this.repo.findById(id);
        if (!existing) throw new NotFoundError(`Charging session ${id} not found`);
        await this.enforceScope(existing, caller);

        if (caller.user_role !== 'super_admin') {
            delete body.charging_session_tariff_id;
            delete body.charging_session_cost;
            delete body.charging_session_discount_id;
            delete body.charging_session_payment_amount;
            delete body.charging_session_payment_status;
        }

        if (Object.keys(body).length === 0) return existing;

        let updated: ChargingSession | null;
        try {
            updated = await this.repo.update(id, body);
        } catch (err: unknown) {
            log.error({ err }, 'Failed to update charging session');
            mapDbError(err, {
                resource: 'Charging session',
                notFound: { foreignKey: 'Referenced resource not found' },
            });
        }
        if (!updated) throw new NotFoundError(`Charging session ${id} not found`);
        return updated;
    }

    /**
     * Delete a session.
     *
     * @throws {@link NotFoundError} When no row matched the supplied id.
     * @throws {@link ForbiddenError} When the caller cannot mutate the
     *         target row.
     *
     * @remarks
     * No tables reference `charging_sessions` with a foreign key, so
     * a delete here cannot raise an FK violation; no `mapDbError`
     * call is needed.
     */
    async delete(id: number, caller: JwtPayload): Promise<void> {
        const existing = await this.repo.findById(id);
        if (!existing) throw new NotFoundError(`Charging session ${id} not found`);
        await this.enforceScope(existing, caller);

        const deleted = await this.repo.delete(id);
        if (!deleted) throw new NotFoundError(`Charging session ${id} not found`);
    }

    /**
     * Async tenant-scope + driver-self-access guard.
     *
     * @param target - The session row the caller is trying to act on.
     * @param caller - The authenticated user (from `request.user`).
     *
     * @throws {@link ForbiddenError} When the caller cannot access the
     *         target row.
     * @throws {@link NotFoundError} When the caller is a driver but
     *         has no driver profile in the database.
     *
     * @remarks
     * Async because the driver branch must hit the database to
     * resolve `caller.sub` to a `driver_id`. Other modules with a
     * driver-self-access pattern do this synchronously by carrying
     * `caller.sub` through to the row's `driver_user_id`; charging
     * sessions only carry `driver_id`, so the lookup is mandatory.
     */
    private async enforceScope(target: ChargingSession, caller: JwtPayload): Promise<void> {
        if (caller.user_role === 'super_admin') return;
        if (caller.company_id === undefined) throw new ForbiddenError('No company assigned');
        if (caller.user_role === 'driver') {
            const driverId = await this.getDriverIdOrThrow(caller.sub);
            if (target.charging_session_driver_id !== driverId) throw new ForbiddenError('Access denied to this session');
            return;
        }
        if (target.charging_session_company_id !== caller.company_id) throw new ForbiddenError('Access denied to this session');
    }

    /**
     * Resolve a Keycloak `sub` to a `driver_id`.
     *
     * @throws {@link NotFoundError} When the user has no driver
     *         profile in the database.
     *
     * @remarks
     * Used by the driver branches of `getAll` and `enforceScope`. A
     * missing driver profile for an authenticated `driver`-role
     * caller is unusual but possible (e.g. the user's role was set
     * before the saga finished provisioning). Returning 404 is
     * preferable to 403 because it correctly reflects the reason
     * for the failure.
     */
    private async getDriverIdOrThrow(userId: string): Promise<number> {
        const driverId = await this.repo.findDriverIdByUserId(userId);
        if (driverId === null) throw new NotFoundError('Driver profile not found');
        return driverId;
    }
}
