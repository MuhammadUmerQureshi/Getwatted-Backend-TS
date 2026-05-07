/**
 * Database access layer for the drivers module.
 *
 * @remarks
 * The repository is the only place in the module that issues SQL. It
 * exposes typed read / update / delete operations against the
 * `drivers` table, plus the create/lookup-by-user-id helpers used by
 * the users-module Keycloak saga (see {@link UsersService}).
 *
 * Every read goes through {@link JOIN_QUERY} so the caller transparently
 * receives the joined `user_*`, `company_name`, and `drivers_group_name`
 * display fields without re-issuing follow-up queries.
 *
 * The class extends {@link BaseRepository} which provides the underlying
 * `query` helper bound to the request-scoped `pg.Pool`.
 *
 * @packageDocumentation
 */

import { BaseRepository } from '../../database/base.repository.js';
import type { Driver, UpdateDriver } from './drivers.types.js';

/**
 * Shared SELECT used by every read path in this repository.
 *
 * @remarks
 * `JOIN users` is inner because every driver row references a user,
 * but `LEFT JOIN companies` and `LEFT JOIN drivers_group` are
 * outer joins because `user_company_id` and `driver_group_id` are
 * both nullable.
 */
const JOIN_QUERY = `
    SELECT
        d.driver_id,
        d.driver_user_id,
        d.driver_group_id,
        d.driver_notif_actions,
        d.driver_notif_payments,
        d.driver_notif_system,
        d.created_at,
        d.updated_at,
        u.user_first_name,
        u.user_last_name,
        u.user_email,
        u.user_phone,
        u.user_company_id,
        c.company_name,
        dg.drivers_group_name
    FROM drivers d
    JOIN users u ON u.user_id = d.driver_user_id
    LEFT JOIN companies c ON c.company_id = u.user_company_id
    LEFT JOIN drivers_group dg ON dg.drivers_group_id = d.driver_group_id
`;

/**
 * CRUD repository for the `drivers` table.
 *
 * @remarks
 * Repository methods return raw rows and never throw business-level
 * errors; mapping not-found rows or unique-violation codes to HTTP
 * errors is the responsibility of
 * {@link ../drivers.service.js | DriversService} or, for the saga
 * helpers, {@link UsersService}.
 */
export class DriversRepository extends BaseRepository {
    /**
     * Fetch every driver in the table, ordered by primary key.
     */
    async findAll(): Promise<Driver[]> {
        const result = await this.query<Driver>(`${JOIN_QUERY} ORDER BY d.driver_id`);
        return result.rows;
    }

    /**
     * Fetch every driver belonging to a single tenant.
     *
     * @param companyId - Owning `user_company_id` to filter by.
     */
    async findByCompanyId(companyId: number): Promise<Driver[]> {
        const result = await this.query<Driver>(
            `${JOIN_QUERY} WHERE u.user_company_id = $1 ORDER BY d.driver_id`,
            [companyId]
        );
        return result.rows;
    }

    /**
     * Look up a single driver by primary key.
     *
     * @param id - Surrogate `driver_id` to search for.
     * @returns The matching {@link Driver}, or `null` if no row exists.
     */
    async findById(id: number): Promise<Driver | null> {
        const result = await this.query<Driver>(
            `${JOIN_QUERY} WHERE d.driver_id = $1`,
            [id]
        );
        return result.rows[0] ?? null;
    }

    /**
     * Look up a driver by their owning user id.
     *
     * @param userId - Keycloak `sub` of the user.
     * @returns The matching {@link Driver}, or `null` if no row exists.
     *
     * @remarks
     * Used by the users-module Keycloak saga to confirm whether a
     * driver row already exists for a given user (e.g. on idempotent
     * provisioning).
     */
    async findByUserId(userId: string): Promise<Driver | null> {
        const result = await this.query<Driver>(
            `${JOIN_QUERY} WHERE d.driver_user_id = $1`,
            [userId]
        );
        return result.rows[0] ?? null;
    }

    /**
     * Insert a new driver row for the given user.
     *
     * @param userId - Keycloak `sub` of the owning user.
     * @returns The freshly inserted {@link Driver}, refetched through
     *          {@link JOIN_QUERY} so the joined display fields are
     *          populated.
     *
     * @remarks
     * Called from the users-module Keycloak saga, **not** from any
     * route on the drivers module. Notification flags and group are
     * left at their database defaults.
     */
    async create(userId: string): Promise<Driver> {
        const result = await this.query<{ driver_id: number }>(
            `INSERT INTO drivers (driver_user_id) VALUES ($1) RETURNING driver_id`,
            [userId]
        );
        return this.findById(result.rows[0].driver_id) as Promise<Driver>;
    }

    /**
     * Delete a driver row by owning user id.
     *
     * @param userId - Keycloak `sub` of the owning user.
     * @returns `true` if a row was removed, `false` if no row matched.
     *
     * @remarks
     * Called from the users-module Keycloak saga as part of the
     * inverse of {@link DriversRepository.create}. Tear-down of a
     * user with associated driver state goes through here so the
     * service layer's tenant scoping can be skipped (the saga is
     * already operating with elevated trust).
     */
    async deleteByUserId(userId: string): Promise<boolean> {
        const result = await this.query(
            'DELETE FROM drivers WHERE driver_user_id = $1',
            [userId]
        );
        return (result.rowCount ?? 0) > 0;
    }

    /**
     * Look up the owning company id of a drivers group.
     *
     * @param groupId - The `drivers_group_id` to look up.
     * @returns The group's `drivers_group_company_id`, or `null` if
     *          the group does not exist.
     *
     * @remarks
     * Used by
     * {@link ../drivers.service.js | DriversService.assertGroupBelongsToCompany}
     * to enforce the cross-table invariant that a driver's group must
     * belong to the same company as the driver.
     */
    async findGroupCompanyId(groupId: number): Promise<number | null> {
        const result = await this.query<{ drivers_group_company_id: number }>(
            'SELECT drivers_group_company_id FROM drivers_group WHERE drivers_group_id = $1',
            [groupId]
        );
        return result.rows[0]?.drivers_group_company_id ?? null;
    }

    /**
     * Apply a partial update to a driver row.
     *
     * @param id - Surrogate `driver_id` of the row to update.
     * @param fields - Subset of {@link UpdateDriver} fields to write.
     * @returns The updated row refetched through {@link JOIN_QUERY},
     *          or `null` if no row matched the supplied id.
     *
     * @remarks
     * Uses `'driver_group_id' in fields` rather than `!== undefined`
     * so a `null` is treated as "set this column to NULL" (explicit
     * unassignment) rather than "skip this column". Notification
     * toggles use the standard `!== undefined` check.
     *
     * `updated_at` is always refreshed to `NOW()`. Parameter binding
     * is index-based so the dynamic SET clause is safe from SQL
     * injection.
     */
    async update(id: number, fields: UpdateDriver): Promise<Driver | null> {
        const setClauses: string[] = [];
        const values: unknown[] = [];
        let idx = 1;

        if ('driver_group_id' in fields)                    { setClauses.push(`driver_group_id = $${idx++}`);      values.push(fields.driver_group_id ?? null); }
        if (fields.driver_notif_actions !== undefined)      { setClauses.push(`driver_notif_actions = $${idx++}`); values.push(fields.driver_notif_actions); }
        if (fields.driver_notif_payments !== undefined)     { setClauses.push(`driver_notif_payments = $${idx++}`); values.push(fields.driver_notif_payments); }
        if (fields.driver_notif_system !== undefined)       { setClauses.push(`driver_notif_system = $${idx++}`);  values.push(fields.driver_notif_system); }

        setClauses.push(`updated_at = NOW()`);
        values.push(id);

        await this.query(
            `UPDATE drivers SET ${setClauses.join(', ')} WHERE driver_id = $${idx}`,
            values
        );
        return this.findById(id);
    }

    /**
     * Delete a driver row by primary key.
     *
     * @param id - Surrogate `driver_id` of the row to delete.
     * @returns `true` if a row was removed, `false` if no row matched.
     *
     * @remarks
     * Charging sessions reference `drivers` via foreign key, so a
     * delete on a driver with session history raises a Postgres
     * foreign-key violation (`SQLSTATE 23503`) which the service maps
     * to a {@link ConflictError}.
     */
    async delete(id: number): Promise<boolean> {
        const result = await this.query(
            'DELETE FROM drivers WHERE driver_id = $1',
            [id]
        );
        return (result.rowCount ?? 0) > 0;
    }
}
