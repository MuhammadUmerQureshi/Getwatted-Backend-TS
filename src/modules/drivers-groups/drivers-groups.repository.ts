/**
 * Database access layer for the drivers-groups module.
 *
 * @remarks
 * The repository is the only place in the module that issues SQL. It
 * exposes typed CRUD operations against the `drivers_group` table,
 * plus the lookup helper used for the cross-table invariant
 * (`findTariffCompanyId`).
 *
 * Every read goes through {@link JOIN_QUERY} so the caller transparently
 * receives the joined `company_name` and `tariffs_name` display
 * fields without re-issuing follow-up queries.
 *
 * The class extends {@link BaseRepository} which provides the underlying
 * `query` helper bound to the request-scoped `pg.Pool`.
 *
 * @packageDocumentation
 */

import { BaseRepository } from '../../database/base.repository.js';
import type { DriverGroup, CreateDriverGroup, UpdateDriverGroup } from './drivers-groups.types.js';

/**
 * Shared SELECT used by every read path in this repository.
 *
 * @remarks
 * `JOIN companies` is inner because `drivers_group_company_id` is
 * `NOT NULL`; `LEFT JOIN tariffs` is outer because
 * `drivers_group_tariff_id` is nullable.
 */
const JOIN_QUERY = `
    SELECT
        dg.drivers_group_id,
        dg.drivers_group_company_id,
        dg.drivers_group_name,
        dg.drivers_group_enabled,
        dg.drivers_group_tariff_id,
        dg.created_at,
        dg.updated_at,
        c.company_name,
        t.tariffs_name
    FROM drivers_group dg
    JOIN companies c ON c.company_id = dg.drivers_group_company_id
    LEFT JOIN tariffs t ON t.tariffs_id = dg.drivers_group_tariff_id
`;

/**
 * CRUD repository for the `drivers_group` table.
 */
export class DriverGroupsRepository extends BaseRepository {
    /**
     * Fetch every driver group, ordered by primary key.
     */
    async findAll(): Promise<DriverGroup[]> {
        const result = await this.query<DriverGroup>(`${JOIN_QUERY} ORDER BY dg.drivers_group_id`);
        return result.rows;
    }

    /**
     * Fetch every driver group belonging to a single tenant.
     *
     * @param companyId - Owning `drivers_group_company_id` to filter by.
     */
    async findByCompanyId(companyId: number): Promise<DriverGroup[]> {
        const result = await this.query<DriverGroup>(
            `${JOIN_QUERY} WHERE dg.drivers_group_company_id = $1 ORDER BY dg.drivers_group_id`,
            [companyId]
        );
        return result.rows;
    }

    /**
     * Look up a single driver group by primary key.
     *
     * @param id - Surrogate `drivers_group_id` to search for.
     * @returns The matching {@link DriverGroup}, or `null` if no row exists.
     */
    async findById(id: number): Promise<DriverGroup | null> {
        const result = await this.query<DriverGroup>(
            `${JOIN_QUERY} WHERE dg.drivers_group_id = $1`,
            [id]
        );
        return result.rows[0] ?? null;
    }

    /**
     * Look up the owning company id of a tariff.
     *
     * @param tariffId - The `tariffs_id` to look up.
     * @returns The tariff's `tariffs_company_id`, or `null` if the
     *          tariff does not exist.
     *
     * @remarks
     * Used by
     * {@link ../drivers-groups.service.js | DriverGroupsService.assertTariffBelongsToCompany}
     * to enforce the cross-table invariant that a driver group's
     * tariff must belong to the same company as the group.
     */
    async findTariffCompanyId(tariffId: number): Promise<number | null> {
        const result = await this.query<{ tariffs_company_id: number }>(
            'SELECT tariffs_company_id FROM tariffs WHERE tariffs_id = $1',
            [tariffId]
        );
        return result.rows[0]?.tariffs_company_id ?? null;
    }

    /**
     * Insert a new row into the `drivers_group` table.
     *
     * @param companyId - Owning `drivers_group_company_id`. Resolved
     *                    by the service from the caller's role and
     *                    JWT claim.
     * @param body - Validated {@link CreateDriverGroup} payload.
     * @returns The freshly inserted row, refetched through
     *          {@link JOIN_QUERY} so the joined display fields are
     *          populated.
     *
     * @remarks
     * Optional fields default to `false` / `null` so the column
     * constraints accept them. Duplicate `drivers_group_name` within
     * the same tenant raises a Postgres unique violation
     * (`SQLSTATE 23505`); a missing referenced id raises a
     * foreign-key violation (`SQLSTATE 23503`). The service layer
     * translates both via {@link mapDbError}.
     */
    async create(companyId: number, body: CreateDriverGroup): Promise<DriverGroup> {
        const result = await this.query<{ drivers_group_id: number }>(
            `INSERT INTO drivers_group (drivers_group_company_id, drivers_group_name, drivers_group_enabled, drivers_group_tariff_id)
             VALUES ($1, $2, $3, $4)
             RETURNING drivers_group_id`,
            [
                companyId,
                body.drivers_group_name,
                body.drivers_group_enabled ?? false,
                body.drivers_group_tariff_id ?? null,
            ]
        );
        return this.findById(result.rows[0].drivers_group_id) as Promise<DriverGroup>;
    }

    /**
     * Apply a partial update to a driver-group row.
     *
     * @param id - Surrogate `drivers_group_id` of the row to update.
     * @param fields - Subset of {@link UpdateDriverGroup} fields to write.
     * @returns The updated row refetched through {@link JOIN_QUERY},
     *          or `null` if no row matched the supplied id.
     *
     * @remarks
     * Uses `'drivers_group_tariff_id' in fields` rather than
     * `!== undefined` so a `null` is treated as "set this column to
     * NULL" (explicit unpinning) rather than "skip this column".
     * Other fields use the standard `!== undefined` check.
     */
    async update(id: number, fields: UpdateDriverGroup): Promise<DriverGroup | null> {
        const setClauses: string[] = [];
        const values: unknown[] = [];
        let idx = 1;

        if (fields.drivers_group_name !== undefined)    { setClauses.push(`drivers_group_name = $${idx++}`);    values.push(fields.drivers_group_name); }
        if (fields.drivers_group_company_id !== undefined) { setClauses.push(`drivers_group_company_id = $${idx++}`); values.push(fields.drivers_group_company_id); }
        if (fields.drivers_group_enabled !== undefined) { setClauses.push(`drivers_group_enabled = $${idx++}`); values.push(fields.drivers_group_enabled); }
        if ('drivers_group_tariff_id' in fields)         { setClauses.push(`drivers_group_tariff_id = $${idx++}`); values.push(fields.drivers_group_tariff_id ?? null); }

        setClauses.push(`updated_at = NOW()`);
        values.push(id);

        await this.query(
            `UPDATE drivers_group SET ${setClauses.join(', ')} WHERE drivers_group_id = $${idx}`,
            values
        );
        return this.findById(id);
    }

    /**
     * Delete a driver-group row by primary key.
     *
     * @param id - Surrogate `drivers_group_id` of the row to delete.
     * @returns `true` if a row was removed, `false` if no row matched.
     *
     * @remarks
     * Driver groups with assigned drivers cannot be deleted; the
     * database raises a foreign-key violation (`SQLSTATE 23503`)
     * which the service maps to a {@link ConflictError}.
     */
    async delete(id: number): Promise<boolean> {
        const result = await this.query(
            'DELETE FROM drivers_group WHERE drivers_group_id = $1',
            [id]
        );
        return (result.rowCount ?? 0) > 0;
    }
}
