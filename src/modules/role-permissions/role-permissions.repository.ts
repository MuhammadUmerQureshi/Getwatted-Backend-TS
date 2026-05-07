/**
 * Database access layer for the role-permissions module.
 *
 * @remarks
 * The repository is the only place in the module that issues SQL. It
 * exposes typed CRUD operations against the `role_permissions` table
 * and hides connection-pool / parameter-binding mechanics from the
 * service layer.
 *
 * Read queries use a join projection that combines the underlying
 * `role_permissions` row with `user_roles.user_role_name` and
 * `permissions.permission_key` so the API can return human-readable
 * fields without an extra round-trip; the write path inserts only the
 * two foreign-key columns and the service re-fetches via the join to
 * present the same shape on `POST` responses.
 *
 * The class extends {@link BaseRepository} which provides the
 * underlying `query` helper bound to the request-scoped `pg.Pool`.
 *
 * @packageDocumentation
 */

import { BaseRepository } from '../../database/base.repository.js';
import type { RolePermission } from './role-permissions.types.js';

/**
 * Common projection used by both `findAll` and `findById`. Joins
 * `user_roles` and `permissions` so the response includes
 * `user_role_name` and `permission_key` without an extra round-trip.
 */
const joinQuery = `
    SELECT
        rp.role_permission_id,
        rp.user_role_id,
        rp.permission_id,
        ur.user_role_name,
        p.permission_key
    FROM role_permissions rp
    JOIN user_roles ur ON ur.user_role_id = rp.user_role_id
    JOIN permissions p ON p.permission_id = rp.permission_id
`;

/**
 * CRUD repository for the `role_permissions` table.
 *
 * @remarks
 * Repository methods return raw rows and never throw business-level
 * errors; mapping not-found rows or unique/FK-violation codes to HTTP
 * errors is the responsibility of
 * {@link ../role-permissions.service.js | RolePermissionsService}.
 */
export class RolePermissionsRepository extends BaseRepository {
    /**
     * Fetch every role-permission grant with the joined columns.
     *
     * @returns All grants, ordered by `role_permission_id`.
     *
     * @remarks
     * Stable ordering by primary key keeps list responses
     * deterministic for clients and tests.
     */
    async findAll(): Promise<RolePermission[]> {
        const result = await this.query<RolePermission>(
            `${joinQuery} ORDER BY rp.role_permission_id`
        );
        return result.rows;
    }

    /**
     * Look up a single grant by primary key.
     *
     * @param id - Surrogate `role_permission_id` to search for.
     * @returns The matching {@link RolePermission}, or `null` if no row exists.
     */
    async findById(id: number): Promise<RolePermission | null> {
        const result = await this.query<RolePermission>(
            `${joinQuery} WHERE rp.role_permission_id = $1`,
            [id]
        );
        return result.rows[0] ?? null;
    }

    /**
     * Insert a new grant linking a role to a permission.
     *
     * @param userRoleId - `user_role_id` of the role receiving the grant.
     * @param permissionId - `permission_id` of the permission being granted.
     * @returns The database-assigned `role_permission_id`.
     *
     * @remarks
     * Returns just the surrogate id (not the joined projection), so the
     * service performs a follow-up {@link RolePermissionsRepository.findById}
     * to materialise the response shape. The
     * `(user_role_id, permission_id)` unique constraint raises a Postgres
     * unique violation (`SQLSTATE 23505`) on duplicates, and the
     * foreign-key constraints on each id raise `23503` for unknown ids;
     * both are translated by the service layer.
     */
    async create(userRoleId: number, permissionId: number): Promise<number> {
        const result = await this.query<{ role_permission_id: number }>(
            `INSERT INTO role_permissions (user_role_id, permission_id)
             VALUES ($1, $2)
             RETURNING role_permission_id`,
            [userRoleId, permissionId]
        );
        return result.rows[0].role_permission_id;
    }

    /**
     * Delete a role-permission grant by primary key.
     *
     * @param id - Surrogate `role_permission_id` of the row to delete.
     * @returns `true` if a row was removed, `false` if no row matched.
     */
    async delete(id: number): Promise<boolean> {
        const result = await this.query(
            'DELETE FROM role_permissions WHERE role_permission_id = $1',
            [id]
        );
        return (result.rowCount ?? 0) > 0;
    }
}