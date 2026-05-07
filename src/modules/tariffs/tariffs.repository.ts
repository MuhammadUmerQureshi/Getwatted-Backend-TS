/**
 * Database access layer for the tariffs module.
 *
 * @remarks
 * The repository is the only place in the module that issues SQL. It
 * exposes typed CRUD operations against the `tariffs` table and hides
 * connection-pool / parameter-binding mechanics from the service layer.
 *
 * The class extends {@link BaseRepository} which provides the underlying
 * `query` helper bound to the request-scoped `pg.Pool`.
 *
 * @packageDocumentation
 */

import { BaseRepository } from '../../database/base.repository.js';
import type { Tariff, CreateTariff, UpdateTariff } from './tariffs.types.js';

/**
 * Shared `SELECT` clause that joins `tariffs` against `companies` to
 * surface the display field `company_name` alongside the raw foreign
 * key. All read methods reuse it so the response shape is identical
 * whether the caller asked for one row or many.
 */
const JOIN_QUERY = `
    SELECT
        t.tariffs_id,
        t.tariffs_company_id,
        t.tariffs_enabled,
        t.tariffs_name,
        t.tariffs_type,
        t.tariffs_per,
        t.tariffs_rate_daytime,
        t.tariffs_rate_nighttime,
        t.tariffs_daytime_from,
        t.tariffs_daytime_to,
        t.tariffs_nighttime_from,
        t.tariffs_nighttime_to,
        t.tariffs_fixed_start_fee,
        t.tariffs_idle_charging_fee,
        t.tariffs_idle_apply_after_sec,
        t.created_at,
        t.updated_at,
        c.company_name
    FROM tariffs t
    JOIN companies c ON c.company_id = t.tariffs_company_id
`;

/**
 * CRUD repository for the `tariffs` table.
 *
 * @remarks
 * Repository methods return raw rows and never throw business-level
 * errors; mapping not-found rows or unique-violation codes to HTTP
 * errors is the responsibility of
 * {@link ../tariffs.service.js | TariffsService}.
 */
export class TariffsRepository extends BaseRepository {
    /**
     * Fetch every tariff in the table, ordered by primary key.
     *
     * @returns All rows in the `tariffs` table with the joined
     *          `company_name` field populated.
     *
     * @remarks
     * Stable ordering by `tariffs_id` keeps list responses deterministic
     * for clients and tests. The service layer is responsible for
     * tenant filtering — this method intentionally returns every row.
     */
    async findAll(): Promise<Tariff[]> {
        const result = await this.query<Tariff>(`${JOIN_QUERY} ORDER BY t.tariffs_id`);
        return result.rows;
    }

    /**
     * Fetch every tariff owned by a single company.
     *
     * @param companyId - Foreign key into `companies.company_id`.
     * @returns Tariffs whose `tariffs_company_id` matches `companyId`,
     *          ordered by primary key.
     */
    async findByCompanyId(companyId: number): Promise<Tariff[]> {
        const result = await this.query<Tariff>(
            `${JOIN_QUERY} WHERE t.tariffs_company_id = $1 ORDER BY t.tariffs_id`,
            [companyId]
        );
        return result.rows;
    }

    /**
     * Look up a single tariff by primary key.
     *
     * @param id - Surrogate `tariffs_id` to search for.
     * @returns The matching {@link Tariff}, or `null` if no row exists.
     */
    async findById(id: number): Promise<Tariff | null> {
        const result = await this.query<Tariff>(
            `${JOIN_QUERY} WHERE t.tariffs_id = $1`,
            [id]
        );
        return result.rows[0] ?? null;
    }

    /**
     * Insert a new row into the `tariffs` table.
     *
     * @param companyId - Owning tenant's `company_id`. Resolved by the
     *                    service layer (caller's claim, or the
     *                    `tariffs_company_id` field for `super_admin`).
     * @param body - Validated {@link CreateTariff} payload.
     * @returns The freshly inserted row, fetched via
     *          {@link TariffsRepository.findById} so the joined
     *          `company_name` is included.
     *
     * @remarks
     * Optional fields default to `null` so the column constraints
     * accept them. A duplicate `(tariffs_company_id, tariffs_name)`
     * pair raises a Postgres unique violation (`SQLSTATE 23505`); a
     * non-existent `companyId` raises a foreign-key violation
     * (`SQLSTATE 23503`). The service maps both to {@link ConflictError}.
     */
    async create(companyId: number, body: CreateTariff): Promise<Tariff> {
        const result = await this.query<{ tariffs_id: number }>(
            `INSERT INTO tariffs (
                tariffs_company_id, tariffs_name, tariffs_enabled,
                tariffs_type, tariffs_per,
                tariffs_rate_daytime, tariffs_rate_nighttime,
                tariffs_daytime_from, tariffs_daytime_to,
                tariffs_nighttime_from, tariffs_nighttime_to,
                tariffs_fixed_start_fee, tariffs_idle_charging_fee, tariffs_idle_apply_after_sec
            ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
            RETURNING tariffs_id`,
            [
                companyId,
                body.tariffs_name,
                body.tariffs_enabled ?? false,
                body.tariffs_type ?? null,
                body.tariffs_per ?? null,
                body.tariffs_rate_daytime ?? null,
                body.tariffs_rate_nighttime ?? null,
                body.tariffs_daytime_from ?? null,
                body.tariffs_daytime_to ?? null,
                body.tariffs_nighttime_from ?? null,
                body.tariffs_nighttime_to ?? null,
                body.tariffs_fixed_start_fee ?? null,
                body.tariffs_idle_charging_fee ?? null,
                body.tariffs_idle_apply_after_sec ?? null,
            ]
        );
        return this.findById(result.rows[0].tariffs_id) as Promise<Tariff>;
    }

    /**
     * Apply a partial update to a tariff row.
     *
     * @param id - Surrogate `tariffs_id` of the row to update.
     * @param fields - Subset of {@link UpdateTariff} fields to write.
     *                 Keys that are `undefined` are skipped, so callers
     *                 can pass through a request body verbatim without
     *                 stripping absent fields first.
     * @returns The updated row (refetched via the JOIN query), or
     *          `null` if no row matched the supplied id.
     *
     * @remarks
     * The SQL is constructed dynamically so only the supplied columns
     * appear in the `SET` clause, avoiding overwrites with stale data.
     * `updated_at` is always refreshed to `NOW()`. Parameter binding is
     * still index-based ($1, $2, ...) so the query is safe from SQL
     * injection despite the dynamic concatenation.
     *
     * The post-update `findById` is used (rather than `RETURNING *`) so
     * the joined `company_name` is included in the response shape.
     */
    async update(id: number, fields: UpdateTariff): Promise<Tariff | null> {
        const setClauses: string[] = [];
        const values: unknown[] = [];
        let idx = 1;

        if (fields.tariffs_name !== undefined)              { setClauses.push(`tariffs_name = $${idx++}`);              values.push(fields.tariffs_name); }
        if (fields.tariffs_company_id !== undefined)        { setClauses.push(`tariffs_company_id = $${idx++}`);        values.push(fields.tariffs_company_id); }
        if (fields.tariffs_enabled !== undefined)           { setClauses.push(`tariffs_enabled = $${idx++}`);           values.push(fields.tariffs_enabled); }
        if (fields.tariffs_type !== undefined)              { setClauses.push(`tariffs_type = $${idx++}`);              values.push(fields.tariffs_type); }
        if (fields.tariffs_per !== undefined)               { setClauses.push(`tariffs_per = $${idx++}`);               values.push(fields.tariffs_per); }
        if (fields.tariffs_rate_daytime !== undefined)      { setClauses.push(`tariffs_rate_daytime = $${idx++}`);      values.push(fields.tariffs_rate_daytime); }
        if (fields.tariffs_rate_nighttime !== undefined)    { setClauses.push(`tariffs_rate_nighttime = $${idx++}`);    values.push(fields.tariffs_rate_nighttime); }
        if (fields.tariffs_daytime_from !== undefined)      { setClauses.push(`tariffs_daytime_from = $${idx++}`);      values.push(fields.tariffs_daytime_from); }
        if (fields.tariffs_daytime_to !== undefined)        { setClauses.push(`tariffs_daytime_to = $${idx++}`);        values.push(fields.tariffs_daytime_to); }
        if (fields.tariffs_nighttime_from !== undefined)    { setClauses.push(`tariffs_nighttime_from = $${idx++}`);    values.push(fields.tariffs_nighttime_from); }
        if (fields.tariffs_nighttime_to !== undefined)      { setClauses.push(`tariffs_nighttime_to = $${idx++}`);      values.push(fields.tariffs_nighttime_to); }
        if (fields.tariffs_fixed_start_fee !== undefined)   { setClauses.push(`tariffs_fixed_start_fee = $${idx++}`);   values.push(fields.tariffs_fixed_start_fee); }
        if (fields.tariffs_idle_charging_fee !== undefined) { setClauses.push(`tariffs_idle_charging_fee = $${idx++}`); values.push(fields.tariffs_idle_charging_fee); }
        if (fields.tariffs_idle_apply_after_sec !== undefined)  { setClauses.push(`tariffs_idle_apply_after_sec = $${idx++}`);  values.push(fields.tariffs_idle_apply_after_sec); }

        setClauses.push(`updated_at = NOW()`);
        values.push(id);

        await this.query(
            `UPDATE tariffs SET ${setClauses.join(', ')} WHERE tariffs_id = $${idx}`,
            values
        );
        return this.findById(id);
    }

    /**
     * Delete a tariff row by primary key.
     *
     * @param id - Surrogate `tariffs_id` of the row to delete.
     * @returns `true` if a row was removed, `false` if no row matched.
     *
     * @remarks
     * Tariffs referenced by a drivers group cannot be deleted; the
     * database raises a foreign-key violation (`SQLSTATE 23503`) which
     * the service maps to a {@link ConflictError}.
     */
    async delete(id: number): Promise<boolean> {
        const result = await this.query(
            'DELETE FROM tariffs WHERE tariffs_id = $1',
            [id]
        );
        return (result.rowCount ?? 0) > 0;
    }
}