/**
 * Database access layer for the site-groups module.
 *
 * @remarks
 * The repository is the only place in the module that issues SQL. It
 * exposes typed CRUD operations against the `sites_group` table and
 * hides connection-pool / parameter-binding mechanics from the service
 * layer.
 *
 * Every read path joins `sites_group` against `companies` so the
 * caller can render `company_name` without issuing a second query.
 * The shared SELECT lives in the {@link JOIN_QUERY} constant to keep
 * the column projection identical across read methods.
 *
 * Two extra queries — {@link SiteGroupsRepository.findByManagerUserId}
 * and {@link SiteGroupsRepository.isManagerAssignedToGroup} — back the
 * manager-role branch in the service layer by joining or probing
 * `sites_group_managers`.
 *
 * The class extends {@link BaseRepository} which provides the
 * underlying `query` helper bound to the request-scoped `pg.Pool`.
 *
 * @packageDocumentation
 */

import { BaseRepository } from '../../database/base.repository.js';
import type { SiteGroup, UpdateSiteGroup } from './site-groups.types.js';

/**
 * Shared `SELECT ... FROM sites_group JOIN companies` projection used
 * by every read method.
 *
 * @remarks
 * Centralising the SELECT prevents column-list drift between read
 * methods — a bug where `findAll` exposes a column that `findById`
 * forgets is impossible if both call into the same template.
 */
const JOIN_QUERY = `
    SELECT
        sg.sites_group_id,
        sg.sites_group_company_id,
        sg.sites_group_name,
        sg.sites_group_enabled,
        sg.created_at,
        sg.updated_at,
        c.company_name
    FROM sites_group sg
    JOIN companies c ON c.company_id = sg.sites_group_company_id
`;

/**
 * CRUD repository for the `sites_group` table.
 *
 * @remarks
 * Repository methods return raw rows and never throw business-level
 * errors; mapping not-found rows or unique/FK-violation codes to HTTP
 * errors is the responsibility of
 * {@link ../site-groups.service.js | SiteGroupsService}.
 */
export class SiteGroupsRepository extends BaseRepository {
    /**
     * Fetch every site group, ordered by primary key.
     *
     * @returns All rows in `sites_group`, joined with `companies`.
     *
     * @remarks
     * No tenant filter — only super-admin reads land here. Stable
     * ordering by `sites_group_id` keeps list responses deterministic
     * for clients and tests.
     */
    async findAll(): Promise<SiteGroup[]> {
        const result = await this.query<SiteGroup>(`${JOIN_QUERY} ORDER BY sg.sites_group_id`);
        return result.rows;
    }

    /**
     * Fetch every site group belonging to a single tenant.
     *
     * @param companyId - The `sites_group_company_id` value to filter by.
     * @returns Groups owned by the supplied tenant.
     */
    async findByCompanyId(companyId: number): Promise<SiteGroup[]> {
        const result = await this.query<SiteGroup>(
            `${JOIN_QUERY} WHERE sg.sites_group_company_id = $1 ORDER BY sg.sites_group_id`,
            [companyId]
        );
        return result.rows;
    }

    /**
     * Look up a single site group by primary key.
     *
     * @param id - Surrogate `sites_group_id` to search for.
     * @returns The matching {@link SiteGroup}, or `null` if no row exists.
     */
    async findById(id: number): Promise<SiteGroup | null> {
        const result = await this.query<SiteGroup>(
            `${JOIN_QUERY} WHERE sg.sites_group_id = $1`,
            [id]
        );
        return result.rows[0] ?? null;
    }

    /**
     * Insert a new row into `sites_group`.
     *
     * @param companyId - Owning tenant's `company_id`.
     * @param groupName - Human-readable group name.
     * @param enabled - Initial enabled flag; defaults to `false`.
     * @returns The freshly inserted row, re-fetched through
     *          {@link SiteGroupsRepository.findById} so the result
     *          includes the joined `company_name`.
     *
     * @remarks
     * The `(sites_group_company_id, sites_group_name)` unique
     * constraint raises a Postgres unique violation
     * (`SQLSTATE 23505`) on duplicates; the service layer catches that
     * and re-throws a {@link ConflictError}. An unknown `companyId`
     * raises a foreign-key violation (`SQLSTATE 23503`) which the
     * service maps to a {@link NotFoundError} via the mapper's
     * `notFound.foreignKey` option.
     */
    async create(
        companyId: number,
        groupName: string,
        enabled?: boolean
    ): Promise<SiteGroup> {
        const result = await this.query<{ sites_group_id: number }>(
            `INSERT INTO sites_group (sites_group_company_id, sites_group_name, sites_group_enabled)
             VALUES ($1, $2, $3)
             RETURNING sites_group_id`,
            [companyId, groupName, enabled ?? false]
        );
        return this.findById(result.rows[0].sites_group_id) as Promise<SiteGroup>;
    }

    /**
     * Apply a partial update to a site group.
     *
     * @param id - Surrogate `sites_group_id` of the row to update.
     * @param fields - Subset of mutable fields to write. Fields omitted
     *                 from `fields` are left at their current values.
     * @returns The updated row (re-fetched to include `company_name`),
     *          or `null` if no row matched the supplied id.
     *
     * @remarks
     * The dynamic `SET` list is built from whichever fields are present
     * on `fields`, then `updated_at = NOW()` is appended so every
     * update bumps the timestamp. The repo always issues an UPDATE,
     * even when only `updated_at` is being touched; the service short-
     * circuits empty bodies before calling here. Like
     * {@link SiteGroupsRepository.create}, a duplicate name surfaces as
     * `23505` and an unknown `sites_group_company_id` surfaces as
     * `23503`; both are translated by the service.
     */
    async update(id: number, fields: UpdateSiteGroup): Promise<SiteGroup | null> {
        const setClauses: string[] = [];
        const values: unknown[] = [];
        let idx = 1;

        if (fields.sites_group_name !== undefined) {
            setClauses.push(`sites_group_name = $${idx++}`);
            values.push(fields.sites_group_name);
        }
        if (fields.sites_group_enabled !== undefined) {
            setClauses.push(`sites_group_enabled = $${idx++}`);
            values.push(fields.sites_group_enabled);
        }
        if (fields.sites_group_company_id !== undefined) {
            setClauses.push(`sites_group_company_id = $${idx++}`);
            values.push(fields.sites_group_company_id);
        }

        setClauses.push(`updated_at = NOW()`);
        values.push(id);

        await this.query(
            `UPDATE sites_group SET ${setClauses.join(', ')} WHERE sites_group_id = $${idx}`,
            values
        );
        return this.findById(id);
    }

    /**
     * Fetch every site group a manager is actively assigned to.
     *
     * @param managerUserId - Keycloak user id of the manager
     *                        (`request.user.sub`).
     * @returns Groups whose `sites_group_managers` row for this user is
     *          flagged active.
     *
     * @remarks
     * Inactive (`sites_group_manager_is_active = false`) assignments are
     * filtered out — a former manager keeps their historical row but
     * loses visibility immediately when their assignment is deactivated.
     */
    async findByManagerUserId(managerUserId: string): Promise<SiteGroup[]> {
        const result = await this.query<SiteGroup>(
            `${JOIN_QUERY}
             JOIN sites_group_managers m ON m.site_group_id = sg.sites_group_id
             WHERE m.manager_user_id = $1 AND m.sites_group_manager_is_active = true
             ORDER BY sg.sites_group_id`,
            [managerUserId]
        );
        return result.rows;
    }

    /**
     * Check whether a manager has an active assignment to a specific
     * group.
     *
     * @param managerUserId - Keycloak user id of the manager.
     * @param groupId - Site-group id to test against.
     * @returns `true` if an active assignment exists.
     *
     * @remarks
     * Backs the manager branch of `getById` — cheaper than fetching the
     * full row and post-filtering, since the service only needs a
     * boolean answer.
     */
    async isManagerAssignedToGroup(managerUserId: string, groupId: number): Promise<boolean> {
        const result = await this.query<{ exists: boolean }>(
            `SELECT EXISTS (
                SELECT 1 FROM sites_group_managers
                WHERE manager_user_id = $1 AND site_group_id = $2 AND sites_group_manager_is_active = true
             ) AS exists`,
            [managerUserId, groupId]
        );
        return result.rows[0]?.exists ?? false;
    }

    /**
     * Delete a site group by primary key.
     *
     * @param id - Surrogate `sites_group_id` of the row to delete.
     * @returns `true` if a row was removed, `false` if no row matched.
     *
     * @remarks
     * Rows with dependent `sites` cannot be deleted; the database
     * raises a foreign-key violation (`SQLSTATE 23503`) which the
     * service maps to a {@link ConflictError}.
     */
    async delete(id: number): Promise<boolean> {
        const result = await this.query(
            'DELETE FROM sites_group WHERE sites_group_id = $1',
            [id]
        );
        return (result.rowCount ?? 0) > 0;
    }
}
