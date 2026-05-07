/**
 * Database access layer for the site-group-managers module.
 *
 * @remarks
 * The repository is the only place in the module that issues SQL. It
 * exposes typed CRUD operations against the `sites_group_managers`
 * table, plus the lookup helpers needed for the cross-table invariants
 * enforced by the service (`findGroupCompanyId`, `findUserRoleName`).
 *
 * Every read goes through {@link JOIN_QUERY} so the caller transparently
 * receives the joined `sites_group_name`, `company_name`, and manager
 * name/email fields without re-issuing follow-up queries.
 *
 * The class extends {@link BaseRepository} which provides the underlying
 * `query` helper bound to the request-scoped `pg.Pool`.
 *
 * @packageDocumentation
 */

import { BaseRepository } from '../../database/base.repository.js';
import type { SiteGroupManager, CreateSiteGroupManager } from './site-group-managers.types.js';

/**
 * Shared SELECT used by every read path in this repository.
 *
 * @remarks
 * Joins `sites_group`, `companies`, and `users` so the response always
 * carries the human-readable display fields plus the
 * `sites_group_company_id` needed by the service's tenant-scope check.
 * All joins are inner joins because the corresponding foreign keys are
 * `NOT NULL`.
 */
const JOIN_QUERY = `
    SELECT
        m.sites_group_manager_id,
        m.site_group_id,
        m.manager_user_id,
        m.assigned_at,
        m.sites_group_manager_is_active,
        m.updated_at,
        sg.sites_group_name,
        sg.sites_group_company_id,
        c.company_name,
        u.user_first_name  AS manager_first_name,
        u.user_last_name   AS manager_last_name,
        u.user_email       AS manager_email
    FROM sites_group_managers m
    JOIN sites_group sg ON sg.sites_group_id = m.site_group_id
    JOIN companies   c  ON c.company_id = sg.sites_group_company_id
    JOIN users       u  ON u.user_id = m.manager_user_id
`;

/**
 * CRUD repository for the `sites_group_managers` table.
 *
 * @remarks
 * Repository methods return raw rows and never throw business-level
 * errors; mapping not-found rows or unique-violation codes to HTTP
 * errors is the responsibility of
 * {@link ../site-group-managers.service.js | SiteGroupManagersService}.
 */
export class SiteGroupManagersRepository extends BaseRepository {
    /**
     * Fetch every assignment in the table, ordered by primary key.
     */
    async findAll(): Promise<SiteGroupManager[]> {
        const result = await this.query<SiteGroupManager>(`${JOIN_QUERY} ORDER BY m.sites_group_manager_id`);
        return result.rows;
    }

    /**
     * Fetch every assignment whose group belongs to a single company.
     *
     * @param companyId - Owning `sites_group_company_id` to filter by.
     * @returns The tenant's assignments in primary-key order.
     */
    async findByCompanyId(companyId: number): Promise<SiteGroupManager[]> {
        const result = await this.query<SiteGroupManager>(
            `${JOIN_QUERY} WHERE sg.sites_group_company_id = $1 ORDER BY m.sites_group_manager_id`,
            [companyId]
        );
        return result.rows;
    }

    /**
     * Fetch every active assignment for a single manager.
     *
     * @param managerUserId - Keycloak `sub` of the manager.
     * @returns The manager's assignments, filtered to active rows, in
     *          primary-key order.
     *
     * @remarks
     * Filters on `sites_group_manager_is_active = true` so a manager
     * who has been soft-deactivated on a group does not see the row in
     * their own listing.
     */
    async findByManagerUserId(managerUserId: string): Promise<SiteGroupManager[]> {
        const result = await this.query<SiteGroupManager>(
            `${JOIN_QUERY} WHERE m.manager_user_id = $1 AND m.sites_group_manager_is_active = true ORDER BY m.sites_group_manager_id`,
            [managerUserId]
        );
        return result.rows;
    }

    /**
     * Look up a single assignment by primary key.
     *
     * @param id - Surrogate `sites_group_manager_id` to search for.
     * @returns The matching {@link SiteGroupManager}, or `null` if no row exists.
     */
    async findById(id: number): Promise<SiteGroupManager | null> {
        const result = await this.query<SiteGroupManager>(
            `${JOIN_QUERY} WHERE m.sites_group_manager_id = $1`,
            [id]
        );
        return result.rows[0] ?? null;
    }

    /**
     * Insert a new assignment row.
     *
     * @param body - Validated {@link CreateSiteGroupManager} payload.
     * @returns The freshly inserted row, refetched through
     *          {@link JOIN_QUERY} so the joined display fields are
     *          populated.
     *
     * @remarks
     * `sites_group_manager_is_active` defaults to `true` when the
     * caller omits it. A duplicate `(site_group_id, manager_user_id)`
     * raises a Postgres unique violation (`SQLSTATE 23505`); a missing
     * `site_group_id` / `manager_user_id` raises a foreign-key
     * violation (`SQLSTATE 23503`). The service layer translates both
     * via {@link mapDbError}.
     */
    async create(body: CreateSiteGroupManager): Promise<SiteGroupManager> {
        const result = await this.query<{ sites_group_manager_id: number }>(
            `INSERT INTO sites_group_managers (site_group_id, manager_user_id, sites_group_manager_is_active)
             VALUES ($1, $2, $3)
             RETURNING sites_group_manager_id`,
            [body.site_group_id, body.manager_user_id, body.sites_group_manager_is_active ?? true]
        );
        return this.findById(result.rows[0].sites_group_manager_id) as Promise<SiteGroupManager>;
    }

    /**
     * Toggle the active flag on an assignment row.
     *
     * @param id - Surrogate `sites_group_manager_id` of the row to update.
     * @param isActive - New value for `sites_group_manager_is_active`.
     * @returns The updated row refetched through {@link JOIN_QUERY},
     *          or `null` if no row matched the supplied id.
     */
    async update(id: number, isActive: boolean): Promise<SiteGroupManager | null> {
        await this.query(
            `UPDATE sites_group_managers SET sites_group_manager_is_active = $1, updated_at = NOW() WHERE sites_group_manager_id = $2`,
            [isActive, id]
        );
        return this.findById(id);
    }

    /**
     * Delete an assignment row by primary key.
     *
     * @param id - Surrogate `sites_group_manager_id` of the row to delete.
     * @returns `true` if a row was removed, `false` if no row matched.
     *
     * @remarks
     * No table references `sites_group_managers`, so a delete here
     * cannot raise an FK violation.
     */
    async delete(id: number): Promise<boolean> {
        const result = await this.query(
            'DELETE FROM sites_group_managers WHERE sites_group_manager_id = $1',
            [id]
        );
        return (result.rowCount ?? 0) > 0;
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
     * {@link ../site-group-managers.service.js | SiteGroupManagersService.assertGroupBelongsToCompany}
     * to enforce the tenant invariant.
     */
    async findGroupCompanyId(groupId: number): Promise<number | null> {
        const result = await this.query<{ sites_group_company_id: number }>(
            'SELECT sites_group_company_id FROM sites_group WHERE sites_group_id = $1',
            [groupId]
        );
        return result.rows[0]?.sites_group_company_id ?? null;
    }

    /**
     * Look up the role name of a user.
     *
     * @param userId - The Keycloak `sub` to look up.
     * @returns The user's role name (e.g. `'manager'`), or `null` if
     *          the user does not exist.
     *
     * @remarks
     * Used by
     * {@link ../site-group-managers.service.js | SiteGroupManagersService.assertUserIsManager}
     * to enforce the role invariant: only users with `'manager'` may
     * be assigned to a site group.
     */
    async findUserRoleName(userId: string): Promise<string | null> {
        const result = await this.query<{ user_role_name: string }>(
            `SELECT ur.user_role_name
             FROM users u
             JOIN user_roles ur ON ur.user_role_id = u.user_role_id
             WHERE u.user_id = $1`,
            [userId]
        );
        return result.rows[0]?.user_role_name ?? null;
    }
}
