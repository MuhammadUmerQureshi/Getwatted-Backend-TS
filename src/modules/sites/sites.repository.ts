/**
 * Database access layer for the sites module.
 *
 * @remarks
 * The repository is the only place in the module that issues SQL. It
 * exposes typed CRUD operations against the `sites` table, plus the
 * lookup helpers needed for the manager-role read path
 * (`findByManagerUserId`, `isManagerAssignedToSite`) and the
 * site-group-belongs-to-company invariant (`findGroupCompanyId`).
 *
 * Every read goes through {@link JOIN_QUERY} so the caller transparently
 * receives the joined `company_name` and `sites_group_name` display
 * fields without re-issuing follow-up queries.
 *
 * The class extends {@link BaseRepository} which provides the underlying
 * `query` helper bound to the request-scoped `pg.Pool`.
 *
 * @packageDocumentation
 */

import { BaseRepository } from '../../database/base.repository.js';
import type { Site, CreateSite, UpdateSite } from './sites.types.js';

/**
 * Shared SELECT used by every read path in this repository.
 *
 * @remarks
 * Joins `companies` and `sites_group` so the response always carries
 * the human-readable `company_name` and `sites_group_name`. Both joins
 * are inner joins because both foreign keys are `NOT NULL` on the
 * `sites` schema; a missing parent row would mean the database is in an
 * inconsistent state regardless.
 */
const JOIN_QUERY = `
    SELECT
        s.site_id,
        s.site_company_id,
        s.site_enabled,
        s.site_name,
        s.site_group_id,
        s.site_address,
        s.site_city,
        s.site_region,
        s.site_country,
        s.site_zip_code,
        s.site_latitude,
        s.site_longitude,
        s.site_tax_rate,
        s.site_contact_name,
        s.site_contact_phone,
        s.site_contact_email,
        s.created_at,
        s.updated_at,
        c.company_name,
        sg.sites_group_name
    FROM sites s
    JOIN companies c ON c.company_id = s.site_company_id
    JOIN sites_group sg ON sg.sites_group_id = s.site_group_id
`;

/**
 * CRUD repository for the `sites` table.
 *
 * @remarks
 * Repository methods return raw rows and never throw business-level
 * errors; mapping not-found rows or unique-violation codes to HTTP
 * errors is the responsibility of
 * {@link ../sites.service.js | SitesService}.
 */
export class SitesRepository extends BaseRepository {
    /**
     * Fetch every site in the table, ordered by primary key.
     *
     * @returns All rows in the `sites` table, with the joined
     *          `company_name` and `sites_group_name` populated.
     */
    async findAll(): Promise<Site[]> {
        const result = await this.query<Site>(`${JOIN_QUERY} ORDER BY s.site_id`);
        return result.rows;
    }

    /**
     * Fetch every site belonging to a single company.
     *
     * @param companyId - Owning `site_company_id` to filter by.
     * @returns The tenant's sites in primary-key order.
     */
    async findByCompanyId(companyId: number): Promise<Site[]> {
        const result = await this.query<Site>(
            `${JOIN_QUERY} WHERE s.site_company_id = $1 ORDER BY s.site_id`,
            [companyId]
        );
        return result.rows;
    }

    /**
     * Look up a single site by primary key.
     *
     * @param id - Surrogate `site_id` to search for.
     * @returns The matching {@link Site}, or `null` if no row exists.
     */
    async findById(id: number): Promise<Site | null> {
        const result = await this.query<Site>(
            `${JOIN_QUERY} WHERE s.site_id = $1`,
            [id]
        );
        return result.rows[0] ?? null;
    }

    /**
     * Fetch every site whose group has the given user assigned as an
     * active manager.
     *
     * @param managerUserId - Keycloak `sub` of the manager.
     * @returns The sites the manager is responsible for, in
     *          primary-key order.
     *
     * @remarks
     * Used by {@link ../sites.service.js | SitesService.getAll} on the
     * `manager` branch. The join filters on
     * `sites_group_manager_is_active = true` so soft-deactivated
     * assignments don't leak read access.
     */
    async findByManagerUserId(managerUserId: string): Promise<Site[]> {
        const result = await this.query<Site>(
            `${JOIN_QUERY}
             JOIN sites_group_managers m ON m.site_group_id = s.site_group_id
             WHERE m.manager_user_id = $1 AND m.sites_group_manager_is_active = true
             ORDER BY s.site_id`,
            [managerUserId]
        );
        return result.rows;
    }

    /**
     * Check whether a manager is assigned to a specific site via its
     * site group.
     *
     * @param managerUserId - Keycloak `sub` of the manager.
     * @param siteId - The `site_id` the manager is trying to read.
     * @returns `true` when an active assignment exists, `false` otherwise.
     *
     * @remarks
     * Used by {@link ../sites.service.js | SitesService.getById} on the
     * `manager` branch. Like {@link SitesRepository.findByManagerUserId},
     * the join filters on `sites_group_manager_is_active = true` so
     * deactivated managers cannot read sites they were once assigned
     * to.
     */
    async isManagerAssignedToSite(managerUserId: string, siteId: number): Promise<boolean> {
        const result = await this.query<{ exists: boolean }>(
            `SELECT EXISTS (
                SELECT 1
                FROM sites_group_managers m
                JOIN sites s ON s.site_group_id = m.site_group_id
                WHERE m.manager_user_id = $1 AND m.sites_group_manager_is_active = true AND s.site_id = $2
             ) AS exists`,
            [managerUserId, siteId]
        );
        return result.rows[0]?.exists ?? false;
    }

    /**
     * Look up the owning company id of a site group.
     *
     * @param groupId - The `sites_group_id` to look up.
     * @returns The group's `sites_group_company_id`, or `null` if the
     *          group does not exist.
     *
     * @remarks
     * Used by
     * {@link ../sites.service.js | SitesService.assertGroupBelongsToCompany}
     * to enforce the cross-table invariant that a site's group must
     * belong to the same company as the site itself.
     */
    async findGroupCompanyId(groupId: number): Promise<number | null> {
        const result = await this.query<{ sites_group_company_id: number }>(
            'SELECT sites_group_company_id FROM sites_group WHERE sites_group_id = $1',
            [groupId]
        );
        return result.rows[0]?.sites_group_company_id ?? null;
    }

    /**
     * Insert a new row into the `sites` table.
     *
     * @param companyId - Owning `site_company_id`. Resolved by the
     *                    service from the caller's role and JWT claim,
     *                    so the value here is always the effective
     *                    tenant — body-supplied values are not trusted.
     * @param body - Validated {@link CreateSite} payload.
     * @returns The freshly inserted row, refetched through
     *          {@link JOIN_QUERY} so the joined `company_name` and
     *          `sites_group_name` are populated.
     *
     * @remarks
     * `INSERT ... RETURNING site_id` is used to retrieve the new
     * primary key, then {@link SitesRepository.findById} is called to
     * re-read the row through the join. This keeps the response shape
     * identical to the read paths.
     *
     * Optional fields default to `null` so the column constraints
     * accept them. Duplicate `site_name` within the same tenant raises
     * a Postgres unique violation (`SQLSTATE 23505`); a missing
     * `site_company_id` / `site_group_id` raises a foreign-key
     * violation (`SQLSTATE 23503`). The service layer translates both
     * via {@link mapDbError}.
     */
    async create(companyId: number, body: CreateSite): Promise<Site> {
        const result = await this.query<{ site_id: number }>(
            `INSERT INTO sites (
                site_company_id, site_name, site_group_id, site_enabled,
                site_address, site_city, site_region, site_country, site_zip_code,
                site_latitude, site_longitude, site_tax_rate,
                site_contact_name, site_contact_phone, site_contact_email
            ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)
            RETURNING site_id`,
            [
                companyId,
                body.site_name,
                body.site_group_id,
                body.site_enabled ?? false,
                body.site_address ?? null,
                body.site_city ?? null,
                body.site_region ?? null,
                body.site_country ?? null,
                body.site_zip_code ?? null,
                body.site_latitude ?? null,
                body.site_longitude ?? null,
                body.site_tax_rate ?? null,
                body.site_contact_name ?? null,
                body.site_contact_phone ?? null,
                body.site_contact_email ?? null,
            ]
        );
        return this.findById(result.rows[0].site_id) as Promise<Site>;
    }

    /**
     * Apply a partial update to a site row.
     *
     * @param id - Surrogate `site_id` of the row to update.
     * @param fields - Subset of {@link UpdateSite} fields to write.
     *                 Keys that are `undefined` are skipped, so callers
     *                 can pass through a request body verbatim without
     *                 stripping absent fields first.
     * @returns The updated row refetched through {@link JOIN_QUERY},
     *          or `null` if no row matched the supplied id.
     *
     * @remarks
     * The SQL is constructed dynamically so only the supplied columns
     * appear in the `SET` clause, avoiding overwrites with stale data.
     * `updated_at` is always refreshed to `NOW()`. Parameter binding is
     * still index-based (`$1`, `$2`, ...) so the query is safe from
     * SQL injection despite the dynamic concatenation.
     *
     * Like {@link SitesRepository.create}, a duplicate `site_name`
     * within the tenant raises a Postgres `23505` and a missing
     * referenced id raises `23503`; both are translated by the service
     * via {@link mapDbError}.
     */
    async update(id: number, fields: UpdateSite): Promise<Site | null> {
        const setClauses: string[] = [];
        const values: unknown[] = [];
        let idx = 1;

        if (fields.site_name !== undefined) { setClauses.push(`site_name = $${idx++}`); values.push(fields.site_name); }
        if (fields.site_group_id !== undefined) { setClauses.push(`site_group_id = $${idx++}`); values.push(fields.site_group_id); }
        if (fields.site_company_id !== undefined) { setClauses.push(`site_company_id = $${idx++}`); values.push(fields.site_company_id); }
        if (fields.site_enabled !== undefined) { setClauses.push(`site_enabled = $${idx++}`); values.push(fields.site_enabled); }
        if (fields.site_address !== undefined) { setClauses.push(`site_address = $${idx++}`); values.push(fields.site_address); }
        if (fields.site_city !== undefined) { setClauses.push(`site_city = $${idx++}`); values.push(fields.site_city); }
        if (fields.site_region !== undefined) { setClauses.push(`site_region = $${idx++}`); values.push(fields.site_region); }
        if (fields.site_country !== undefined) { setClauses.push(`site_country = $${idx++}`); values.push(fields.site_country); }
        if (fields.site_zip_code !== undefined) { setClauses.push(`site_zip_code = $${idx++}`); values.push(fields.site_zip_code); }
        if (fields.site_latitude !== undefined) { setClauses.push(`site_latitude = $${idx++}`); values.push(fields.site_latitude); }
        if (fields.site_longitude !== undefined) { setClauses.push(`site_longitude = $${idx++}`); values.push(fields.site_longitude); }
        if (fields.site_tax_rate !== undefined) { setClauses.push(`site_tax_rate = $${idx++}`); values.push(fields.site_tax_rate); }
        if (fields.site_contact_name !== undefined) { setClauses.push(`site_contact_name = $${idx++}`); values.push(fields.site_contact_name); }
        if (fields.site_contact_phone !== undefined) { setClauses.push(`site_contact_phone = $${idx++}`); values.push(fields.site_contact_phone); }
        if (fields.site_contact_email !== undefined) { setClauses.push(`site_contact_email = $${idx++}`); values.push(fields.site_contact_email); }

        setClauses.push(`updated_at = NOW()`);
        values.push(id);

        await this.query(
            `UPDATE sites SET ${setClauses.join(', ')} WHERE site_id = $${idx}`,
            values
        );
        return this.findById(id);
    }

    /**
     * Delete a site row by primary key.
     *
     * @param id - Surrogate `site_id` of the row to delete.
     * @returns `true` if a row was removed, `false` if no row matched.
     *
     * @remarks
     * Sites with dependent rows (e.g. chargers, charging sessions)
     * cannot be deleted; the database raises a foreign-key violation
     * (`SQLSTATE 23503`) which the service maps to a
     * {@link ConflictError}.
     */
    async delete(id: number): Promise<boolean> {
        const result = await this.query(
            'DELETE FROM sites WHERE site_id = $1',
            [id]
        );
        return (result.rowCount ?? 0) > 0;
    }
}
