/**
 * Database access layer for the chargers module.
 *
 * @remarks
 * The repository is the only place in the module that issues SQL.
 * Composite-key methods (`findById`, `update`, `delete`) take the
 * `(site, charger, company)` triple explicitly because there is no
 * single surrogate id; super-admin callers without an implicit
 * tenant use {@link ChargersRepository.findByIdNoCompany} for reads.
 *
 * Every read goes through {@link JOIN_QUERY} so the caller transparently
 * receives the joined `company_name` and `site_name` display fields
 * without re-issuing follow-up queries.
 *
 * The class extends {@link BaseRepository} which provides the underlying
 * `query` helper bound to the request-scoped `pg.Pool`.
 *
 * @packageDocumentation
 */

import { BaseRepository } from '../../database/base.repository.js';
import type { Charger, CreateCharger, UpdateCharger } from './chargers.types.js';

const JOIN_QUERY = `
    SELECT
        ch.charger_id,
        ch.charger_company_id,
        ch.charger_site_id,
        ch.charger_name,
        ch.charger_latitude,
        ch.charger_longitude,
        ch.charger_brand,
        ch.charger_model,
        ch.charger_type,
        ch.charger_serial,
        ch.charger_meter,
        ch.charger_meter_serial,
        ch.charger_pincode,
        ch.charger_ws_url,
        ch.charger_iccid,
        ch.charger_availability,
        ch.charger_is_online,
        ch.charger_enabled,
        ch.charger_access_type,
        ch.charger_active_24x7,
        ch.charger_mon_from, ch.charger_mon_to,
        ch.charger_tue_from, ch.charger_tue_to,
        ch.charger_wed_from, ch.charger_wed_to,
        ch.charger_thu_from, ch.charger_thu_to,
        ch.charger_fri_from, ch.charger_fri_to,
        ch.charger_sat_from, ch.charger_sat_to,
        ch.charger_sun_from, ch.charger_sun_to,
        ch.charger_last_conn,
        ch.charger_last_disconn,
        ch.charger_last_heartbeat,
        ch.charger_photo,
        ch.charger_firmware_version,
        ch.created_at,
        ch.updated_at,
        co.company_name,
        s.site_name
    FROM chargers ch
    JOIN companies co ON co.company_id = ch.charger_company_id
    JOIN sites s ON s.site_id = ch.charger_site_id
`;

export class ChargersRepository extends BaseRepository {
    async findAll(): Promise<Charger[]> {
        const result = await this.query<Charger>(`${JOIN_QUERY} ORDER BY ch.charger_company_id, ch.charger_site_id, ch.charger_id`);
        return result.rows;
    }

    async findByCompanyId(companyId: number): Promise<Charger[]> {
        const result = await this.query<Charger>(
            `${JOIN_QUERY} WHERE ch.charger_company_id = $1 ORDER BY ch.charger_site_id, ch.charger_id`,
            [companyId]
        );
        return result.rows;
    }

    async findById(siteId: number, chargerId: number, companyId: number): Promise<Charger | null> {
        const result = await this.query<Charger>(
            `${JOIN_QUERY} WHERE ch.charger_id = $1 AND ch.charger_company_id = $2 AND ch.charger_site_id = $3`,
            [chargerId, companyId, siteId]
        );
        return result.rows[0] ?? null;
    }

    /**
     * Insert a new charger row.
     *
     * @param companyId - Effective `charger_company_id`. Resolved by
     *                    the service from the caller's role and JWT
     *                    claim, so the value here is always the
     *                    intended tenant — body-supplied values are
     *                    not trusted.
     * @param body - Validated {@link CreateCharger} payload.
     * @returns The freshly inserted row, refetched through
     *          {@link JOIN_QUERY} so the joined display fields are
     *          populated.
     *
     * @remarks
     * Optional fields default to `null` (or `true` for the boolean
     * availability flags) so the column constraints accept them.
     * A duplicate composite key raises a Postgres unique violation
     * (`SQLSTATE 23505`); a missing referenced site or company
     * raises a foreign-key violation (`SQLSTATE 23503`). The service
     * layer translates both via {@link mapDbError}.
     */
    async create(companyId: number, body: CreateCharger): Promise<Charger> {
        await this.query(
            `INSERT INTO chargers (
                charger_id, charger_company_id, charger_site_id, charger_name,
                charger_latitude, charger_longitude, charger_brand, charger_model,
                charger_type, charger_serial, charger_meter, charger_meter_serial,
                charger_pincode, charger_ws_url, charger_iccid,
                charger_availability, charger_enabled, charger_access_type, charger_active_24x7,
                charger_mon_from, charger_mon_to,
                charger_tue_from, charger_tue_to,
                charger_wed_from, charger_wed_to,
                charger_thu_from, charger_thu_to,
                charger_fri_from, charger_fri_to,
                charger_sat_from, charger_sat_to,
                charger_sun_from, charger_sun_to,
                charger_photo, charger_firmware_version
            ) VALUES (
                $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,
                $16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27,$28,$29,$30,$31,$32,$33,$34,$35
            )`,
            [
                body.charger_id, companyId, body.charger_site_id, body.charger_name,
                body.charger_latitude ?? null, body.charger_longitude ?? null,
                body.charger_brand ?? null, body.charger_model ?? null,
                body.charger_type ?? null, body.charger_serial ?? null,
                body.charger_meter ?? null, body.charger_meter_serial ?? null,
                body.charger_pincode ?? null, body.charger_ws_url ?? null, body.charger_iccid ?? null,
                body.charger_availability ?? true, body.charger_enabled ?? true,
                body.charger_access_type ?? null, body.charger_active_24x7 ?? true,
                body.charger_mon_from ?? null, body.charger_mon_to ?? null,
                body.charger_tue_from ?? null, body.charger_tue_to ?? null,
                body.charger_wed_from ?? null, body.charger_wed_to ?? null,
                body.charger_thu_from ?? null, body.charger_thu_to ?? null,
                body.charger_fri_from ?? null, body.charger_fri_to ?? null,
                body.charger_sat_from ?? null, body.charger_sat_to ?? null,
                body.charger_sun_from ?? null, body.charger_sun_to ?? null,
                body.charger_photo ?? null, body.charger_firmware_version ?? null,
            ]
        );
        return this.findById(body.charger_site_id, body.charger_id, companyId) as Promise<Charger>;
    }

    /**
     * Apply a partial update to a charger row.
     *
     * @param siteId - `charger_site_id` portion of the composite key.
     * @param chargerId - `charger_id` portion of the composite key.
     * @param companyId - `charger_company_id` portion of the composite key.
     * @param fields - Subset of {@link UpdateCharger} fields to write.
     * @returns The updated row refetched through {@link JOIN_QUERY},
     *          or `null` if no row matched.
     *
     * @remarks
     * The SQL is constructed dynamically so only the supplied columns
     * appear in the `SET` clause, avoiding overwrites with stale
     * data. `updated_at` is always refreshed to `NOW()`. Parameter
     * binding is index-based so the dynamic SET clause is safe from
     * SQL injection.
     */
    async update(siteId: number, chargerId: number, companyId: number, fields: UpdateCharger): Promise<Charger | null> {
        const setClauses: string[] = [];
        const values: unknown[] = [];
        let idx = 1;

        if (fields.charger_name !== undefined)             { setClauses.push(`charger_name = $${idx++}`);             values.push(fields.charger_name); }
        if (fields.charger_company_id !== undefined)       { setClauses.push(`charger_company_id = $${idx++}`);       values.push(fields.charger_company_id); }
        if (fields.charger_latitude !== undefined)         { setClauses.push(`charger_latitude = $${idx++}`);         values.push(fields.charger_latitude); }
        if (fields.charger_longitude !== undefined)        { setClauses.push(`charger_longitude = $${idx++}`);        values.push(fields.charger_longitude); }
        if (fields.charger_brand !== undefined)            { setClauses.push(`charger_brand = $${idx++}`);            values.push(fields.charger_brand); }
        if (fields.charger_model !== undefined)            { setClauses.push(`charger_model = $${idx++}`);            values.push(fields.charger_model); }
        if (fields.charger_type !== undefined)             { setClauses.push(`charger_type = $${idx++}`);             values.push(fields.charger_type); }
        if (fields.charger_serial !== undefined)           { setClauses.push(`charger_serial = $${idx++}`);           values.push(fields.charger_serial); }
        if (fields.charger_meter !== undefined)            { setClauses.push(`charger_meter = $${idx++}`);            values.push(fields.charger_meter); }
        if (fields.charger_meter_serial !== undefined)     { setClauses.push(`charger_meter_serial = $${idx++}`);     values.push(fields.charger_meter_serial); }
        if (fields.charger_pincode !== undefined)          { setClauses.push(`charger_pincode = $${idx++}`);          values.push(fields.charger_pincode); }
        if (fields.charger_ws_url !== undefined)           { setClauses.push(`charger_ws_url = $${idx++}`);           values.push(fields.charger_ws_url); }
        if (fields.charger_iccid !== undefined)            { setClauses.push(`charger_iccid = $${idx++}`);            values.push(fields.charger_iccid); }
        if (fields.charger_availability !== undefined)     { setClauses.push(`charger_availability = $${idx++}`);     values.push(fields.charger_availability); }
        if (fields.charger_enabled !== undefined)          { setClauses.push(`charger_enabled = $${idx++}`);          values.push(fields.charger_enabled); }
        if (fields.charger_access_type !== undefined)      { setClauses.push(`charger_access_type = $${idx++}`);      values.push(fields.charger_access_type); }
        if (fields.charger_active_24x7 !== undefined)      { setClauses.push(`charger_active_24x7 = $${idx++}`);      values.push(fields.charger_active_24x7); }
        if (fields.charger_mon_from !== undefined)         { setClauses.push(`charger_mon_from = $${idx++}`);         values.push(fields.charger_mon_from); }
        if (fields.charger_mon_to !== undefined)           { setClauses.push(`charger_mon_to = $${idx++}`);           values.push(fields.charger_mon_to); }
        if (fields.charger_tue_from !== undefined)         { setClauses.push(`charger_tue_from = $${idx++}`);         values.push(fields.charger_tue_from); }
        if (fields.charger_tue_to !== undefined)           { setClauses.push(`charger_tue_to = $${idx++}`);           values.push(fields.charger_tue_to); }
        if (fields.charger_wed_from !== undefined)         { setClauses.push(`charger_wed_from = $${idx++}`);         values.push(fields.charger_wed_from); }
        if (fields.charger_wed_to !== undefined)           { setClauses.push(`charger_wed_to = $${idx++}`);           values.push(fields.charger_wed_to); }
        if (fields.charger_thu_from !== undefined)         { setClauses.push(`charger_thu_from = $${idx++}`);         values.push(fields.charger_thu_from); }
        if (fields.charger_thu_to !== undefined)           { setClauses.push(`charger_thu_to = $${idx++}`);           values.push(fields.charger_thu_to); }
        if (fields.charger_fri_from !== undefined)         { setClauses.push(`charger_fri_from = $${idx++}`);         values.push(fields.charger_fri_from); }
        if (fields.charger_fri_to !== undefined)           { setClauses.push(`charger_fri_to = $${idx++}`);           values.push(fields.charger_fri_to); }
        if (fields.charger_sat_from !== undefined)         { setClauses.push(`charger_sat_from = $${idx++}`);         values.push(fields.charger_sat_from); }
        if (fields.charger_sat_to !== undefined)           { setClauses.push(`charger_sat_to = $${idx++}`);           values.push(fields.charger_sat_to); }
        if (fields.charger_sun_from !== undefined)         { setClauses.push(`charger_sun_from = $${idx++}`);         values.push(fields.charger_sun_from); }
        if (fields.charger_sun_to !== undefined)           { setClauses.push(`charger_sun_to = $${idx++}`);           values.push(fields.charger_sun_to); }
        if (fields.charger_photo !== undefined)            { setClauses.push(`charger_photo = $${idx++}`);            values.push(fields.charger_photo); }
        if (fields.charger_firmware_version !== undefined) { setClauses.push(`charger_firmware_version = $${idx++}`); values.push(fields.charger_firmware_version); }

        setClauses.push(`updated_at = NOW()`);
        values.push(chargerId, companyId, siteId);

        await this.query(
            `UPDATE chargers SET ${setClauses.join(', ')} WHERE charger_id = $${idx} AND charger_company_id = $${idx + 1} AND charger_site_id = $${idx + 2}`,
            values
        );
        return this.findById(siteId, chargerId, companyId);
    }

    /**
     * Look up a single charger without a tenant filter.
     *
     * @param siteId - `charger_site_id` portion of the composite key.
     * @param chargerId - `charger_id` portion of the composite key.
     * @returns The matching {@link Charger}, or `null` if no row exists.
     *
     * @remarks
     * Used by super-admin reads, where there is no implicit tenant
     * to filter by. `LIMIT 1` guards against the (theoretical) case
     * where `(site, charger)` is not unique across tenants, even
     * though the underlying composite primary key includes the
     * tenant.
     */
    async findByIdNoCompany(siteId: number, chargerId: number): Promise<Charger | null> {
        const result = await this.query<Charger>(
            `${JOIN_QUERY} WHERE ch.charger_id = $1 AND ch.charger_site_id = $2 LIMIT 1`,
            [chargerId, siteId]
        );
        return result.rows[0] ?? null;
    }

    /**
     * Delete a charger row by its composite key.
     *
     * @param siteId - `charger_site_id` portion of the composite key.
     * @param chargerId - `charger_id` portion of the composite key.
     * @param companyId - `charger_company_id` portion of the composite key.
     * @returns `true` if a row was removed, `false` if no row matched.
     *
     * @remarks
     * Connectors and charging sessions reference `chargers` via
     * foreign key, so a delete on a charger with dependent rows
     * raises a Postgres `23503` which the service maps to a
     * {@link ConflictError}.
     */
    async delete(siteId: number, chargerId: number, companyId: number): Promise<boolean> {
        const result = await this.query(
            'DELETE FROM chargers WHERE charger_id = $1 AND charger_company_id = $2 AND charger_site_id = $3',
            [chargerId, companyId, siteId]
        );
        return (result.rowCount ?? 0) > 0;
    }
}