/**
 * Database access layer for the charging-sessions module.
 *
 * @remarks
 * The repository is the only place in the module that issues SQL.
 * Reads always go through {@link JOIN_QUERY} to surface the joined
 * display fields (`company_name`, `site_name`, `charger_name`,
 * `connector_type`, `driver_user_id`, `tariffs_name`).
 *
 * The `chargers` and `connectors` joins use the full composite-key
 * shape so the row produced by the join is unambiguously the right
 * one even though `(charger_id, site_id)` and
 * `(connector_id, charger_id, site_id)` are not globally unique on
 * their own.
 *
 * @packageDocumentation
 */

import { BaseRepository } from '../../database/base.repository.js';
import type { ChargingSession, CreateChargingSession, UpdateChargingSession } from './charging-sessions.types.js';

const JOIN_QUERY = `
    SELECT
        cs.charging_session_id,
        cs.charging_session_company_id,
        cs.charging_session_site_id,
        cs.charging_session_charger_id,
        cs.charging_session_connector_id,
        cs.charging_session_driver_id,
        cs.charging_session_rfid_card,
        cs.charging_session_start_time,
        cs.charging_session_end_time,
        cs.charging_session_duration,
        cs.charging_session_stop_reason,
        cs.charging_session_status,
        cs.charging_session_energy_kwh,
        cs.charging_session_tariff_id,
        cs.charging_session_cost,
        cs.charging_session_discount_id,
        cs.charging_session_payment_amount,
        cs.charging_session_payment_status,
        cs.created_at,
        cs.updated_at,
        co.company_name,
        s.site_name,
        ch.charger_name,
        conn.connector_type,
        d.driver_user_id,
        t.tariffs_name
    FROM charging_sessions cs
    JOIN companies co ON co.company_id = cs.charging_session_company_id
    JOIN sites s ON s.site_id = cs.charging_session_site_id
    JOIN chargers ch ON ch.charger_id = cs.charging_session_charger_id
        AND ch.charger_company_id = cs.charging_session_company_id
        AND ch.charger_site_id = cs.charging_session_site_id
    JOIN connectors conn ON conn.connector_id = cs.charging_session_connector_id
        AND conn.connector_company_id = cs.charging_session_company_id
        AND conn.connector_site_id = cs.charging_session_site_id
        AND conn.connector_charger_id = cs.charging_session_charger_id
    LEFT JOIN drivers d ON d.driver_id = cs.charging_session_driver_id
    LEFT JOIN tariffs t ON t.tariffs_id = cs.charging_session_tariff_id
`;

/**
 * CRUD repository for the `charging_sessions` table.
 */
export class ChargingSessionsRepository extends BaseRepository {
    /**
     * Fetch every session, ordered by primary key.
     */
    async findAll(): Promise<ChargingSession[]> {
        const result = await this.query<ChargingSession>(`${JOIN_QUERY} ORDER BY cs.charging_session_id`);
        return result.rows;
    }

    /**
     * Fetch every session belonging to a single tenant.
     */
    async findByCompanyId(companyId: number): Promise<ChargingSession[]> {
        const result = await this.query<ChargingSession>(
            `${JOIN_QUERY} WHERE cs.charging_session_company_id = $1 ORDER BY cs.charging_session_id`,
            [companyId]
        );
        return result.rows;
    }

    /**
     * Fetch every session belonging to a single driver.
     */
    async findByDriverId(driverId: number): Promise<ChargingSession[]> {
        const result = await this.query<ChargingSession>(
            `${JOIN_QUERY} WHERE cs.charging_session_driver_id = $1 ORDER BY cs.charging_session_id`,
            [driverId]
        );
        return result.rows;
    }

    /**
     * Look up a single session by primary key.
     */
    async findById(id: number): Promise<ChargingSession | null> {
        const result = await this.query<ChargingSession>(
            `${JOIN_QUERY} WHERE cs.charging_session_id = $1`,
            [id]
        );
        return result.rows[0] ?? null;
    }

    /**
     * Resolve a Keycloak `sub` to a `driver_id`.
     *
     * @returns The matching `driver_id`, or `null` if the user has
     *          no driver profile.
     *
     * @remarks
     * Used by
     * {@link ../charging-sessions.service.js | ChargingSessionsService.getDriverIdOrThrow}
     * for the driver branch of tenant scoping.
     */
    async findDriverIdByUserId(userId: string): Promise<number | null> {
        const result = await this.query<{ driver_id: number }>(
            'SELECT driver_id FROM drivers WHERE driver_user_id = $1',
            [userId]
        );
        return result.rows[0]?.driver_id ?? null;
    }

    /**
     * Insert a new session row.
     *
     * @param companyId - Effective `charging_session_company_id`.
     *                    Resolved by the service from the caller's
     *                    role and JWT claim.
     * @param body - Validated {@link CreateChargingSession} payload.
     * @returns The freshly inserted row, refetched through
     *          {@link JOIN_QUERY}.
     *
     * @remarks
     * A missing referenced row raises a Postgres foreign-key
     * violation (`SQLSTATE 23503`); the service translates it via
     * {@link mapDbError}.
     */
    async create(companyId: number, body: CreateChargingSession): Promise<ChargingSession> {
        const result = await this.query<{ charging_session_id: number }>(
            `INSERT INTO charging_sessions (
                charging_session_company_id, charging_session_site_id,
                charging_session_charger_id, charging_session_connector_id,
                charging_session_driver_id, charging_session_rfid_card,
                charging_session_start_time, charging_session_end_time,
                charging_session_duration, charging_session_stop_reason,
                charging_session_status, charging_session_energy_kwh,
                charging_session_tariff_id, charging_session_cost,
                charging_session_discount_id, charging_session_payment_amount,
                charging_session_payment_status
            ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)
            RETURNING charging_session_id`,
            [
                companyId,
                body.charging_session_site_id,
                body.charging_session_charger_id,
                body.charging_session_connector_id,
                body.charging_session_driver_id ?? null,
                body.charging_session_rfid_card ?? null,
                body.charging_session_start_time ?? null,
                body.charging_session_end_time ?? null,
                body.charging_session_duration ?? null,
                body.charging_session_stop_reason ?? null,
                body.charging_session_status ?? null,
                body.charging_session_energy_kwh ?? null,
                body.charging_session_tariff_id ?? null,
                body.charging_session_cost ?? null,
                body.charging_session_discount_id ?? null,
                body.charging_session_payment_amount ?? null,
                body.charging_session_payment_status ?? null,
            ]
        );
        return this.findById(result.rows[0].charging_session_id) as Promise<ChargingSession>;
    }

    /**
     * Apply a partial update to a session row.
     *
     * @remarks
     * Uses `'<field>' in fields` rather than `!== undefined` for
     * `charging_session_driver_id`, `_tariff_id`, and
     * `_discount_id` so a `null` is treated as "set this column to
     * NULL" (explicit unsetting) rather than "skip this column".
     * Other fields use the standard `!== undefined` check.
     *
     * `updated_at` is always refreshed to `NOW()`. Index-based
     * parameter binding keeps the dynamic SET clause safe from SQL
     * injection.
     */
    async update(id: number, fields: UpdateChargingSession): Promise<ChargingSession | null> {
        const setClauses: string[] = [];
        const values: unknown[] = [];
        let idx = 1;

        if ('charging_session_driver_id' in fields)        { setClauses.push(`charging_session_driver_id = $${idx++}`);        values.push(fields.charging_session_driver_id); }
        if (fields.charging_session_rfid_card !== undefined)      { setClauses.push(`charging_session_rfid_card = $${idx++}`);      values.push(fields.charging_session_rfid_card); }
        if (fields.charging_session_start_time !== undefined)     { setClauses.push(`charging_session_start_time = $${idx++}`);     values.push(fields.charging_session_start_time); }
        if (fields.charging_session_end_time !== undefined)       { setClauses.push(`charging_session_end_time = $${idx++}`);       values.push(fields.charging_session_end_time); }
        if (fields.charging_session_duration !== undefined)       { setClauses.push(`charging_session_duration = $${idx++}`);       values.push(fields.charging_session_duration); }
        if (fields.charging_session_stop_reason !== undefined)    { setClauses.push(`charging_session_stop_reason = $${idx++}`);    values.push(fields.charging_session_stop_reason); }
        if (fields.charging_session_status !== undefined)         { setClauses.push(`charging_session_status = $${idx++}`);         values.push(fields.charging_session_status); }
        if (fields.charging_session_energy_kwh !== undefined)     { setClauses.push(`charging_session_energy_kwh = $${idx++}`);     values.push(fields.charging_session_energy_kwh); }
        if ('charging_session_tariff_id' in fields)        { setClauses.push(`charging_session_tariff_id = $${idx++}`);        values.push(fields.charging_session_tariff_id); }
        if (fields.charging_session_cost !== undefined)           { setClauses.push(`charging_session_cost = $${idx++}`);           values.push(fields.charging_session_cost); }
        if ('charging_session_discount_id' in fields)      { setClauses.push(`charging_session_discount_id = $${idx++}`);      values.push(fields.charging_session_discount_id); }
        if (fields.charging_session_payment_amount !== undefined) { setClauses.push(`charging_session_payment_amount = $${idx++}`); values.push(fields.charging_session_payment_amount); }
        if (fields.charging_session_payment_status !== undefined) { setClauses.push(`charging_session_payment_status = $${idx++}`); values.push(fields.charging_session_payment_status); }

        setClauses.push(`updated_at = NOW()`);
        values.push(id);

        await this.query(
            `UPDATE charging_sessions SET ${setClauses.join(', ')} WHERE charging_session_id = $${idx}`,
            values
        );
        return this.findById(id);
    }

    /**
     * Delete a session row by primary key.
     *
     * @remarks
     * No tables reference `charging_sessions` with a foreign key, so
     * this cannot raise an FK violation.
     */
    async delete(id: number): Promise<boolean> {
        const result = await this.query(
            'DELETE FROM charging_sessions WHERE charging_session_id = $1',
            [id]
        );
        return (result.rowCount ?? 0) > 0;
    }
}