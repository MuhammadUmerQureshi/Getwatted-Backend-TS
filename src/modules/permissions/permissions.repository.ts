/**
 * Database access layer for the permissions module.
 *
 * @remarks
 * The repository is the only place in the module that issues SQL. It
 * exposes typed CRUD operations against the `permissions` table and
 * hides connection-pool / parameter-binding mechanics from the service
 * layer.
 *
 * The class extends {@link BaseRepository} which provides the
 * underlying `query` helper bound to the request-scoped `pg.Pool`.
 *
 * @packageDocumentation
 */

import { BaseRepository } from '../../database/base.repository.js';
import type { Permission } from './permissions.types.js';

/**
 * CRUD repository for the `permissions` table.
 *
 * @remarks
 * Repository methods return raw rows and never throw business-level
 * errors; mapping not-found rows or unique-violation codes to HTTP
 * errors is the responsibility of
 * {@link ../permissions.service.js | PermissionsService}.
 */
export class PermissionsRepository extends BaseRepository {
    /**
     * Fetch every permission, ordered by primary key.
     *
     * @returns All rows in the `permissions` table.
     *
     * @remarks
     * Stable ordering by `permission_id` keeps list responses
     * deterministic for clients and tests. The catalogue is small
     * enough that pagination is unnecessary.
     */
    async findAll(): Promise<Permission[]> {
        const result = await this.query<Permission>(
            'SELECT * FROM permissions ORDER BY permission_id'
        );
        return result.rows;
    }

    /**
     * Look up a single permission by primary key.
     *
     * @param id - Surrogate `permission_id` to search for.
     * @returns The matching {@link Permission}, or `null` if no row exists.
     */
    async findById(id: number): Promise<Permission | null> {
        const result = await this.query<Permission>(
            'SELECT * FROM permissions WHERE permission_id = $1',
            [id]
        );
        return result.rows[0] ?? null;
    }

    /**
     * Insert a new row into the `permissions` table.
     *
     * @param resourceName - Resource the permission applies to.
     * @param operation - CRUD verb the permission grants.
     * @param permissionKey - Denormalised `${resourceName}:${operation}`
     *                        composed by the service.
     * @returns The freshly inserted row, including the database-assigned
     *          `permission_id`.
     *
     * @remarks
     * The `(resource_name, operation)` unique constraint raises a
     * Postgres unique violation (`SQLSTATE 23505`) on duplicates; the
     * service layer catches that and re-throws a {@link ConflictError}.
     */
    async create(resourceName: string, operation: string, permissionKey: string): Promise<Permission> {
        const result = await this.query<Permission>(
            `INSERT INTO permissions (resource_name, operation, permission_key)
             VALUES ($1, $2, $3)
             RETURNING *`,
            [resourceName, operation, permissionKey]
        );
        return result.rows[0];
    }

    /**
     * Replace the mutable columns of a permission row.
     *
     * @param id - Surrogate `permission_id` of the row to update.
     * @param resourceName - Resolved resource name (existing value or
     *                       new value supplied by the caller).
     * @param operation - Resolved operation.
     * @param permissionKey - Recomputed `${resourceName}:${operation}`.
     * @returns The updated row, or `null` if no row matched the
     *          supplied id.
     *
     * @remarks
     * The service layer is responsible for resolving partial updates
     * against the existing row before calling this method, so the
     * repository receives fully-resolved values rather than a `Partial`.
     * Like {@link PermissionsRepository.create}, a duplicate
     * `(resource_name, operation)` pair surfaces as a Postgres `23505`
     * and is mapped to a {@link ConflictError} by the service.
     */
    async update(id: number, resourceName: string, operation: string, permissionKey: string): Promise<Permission | null> {
        const result = await this.query<Permission>(
            `UPDATE permissions
             SET resource_name = $1, operation = $2, permission_key = $3
             WHERE permission_id = $4
             RETURNING *`,
            [resourceName, operation, permissionKey, id]
        );
        return result.rows[0] ?? null;
    }

    /**
     * Delete a permission row by primary key.
     *
     * @param id - Surrogate `permission_id` of the row to delete.
     * @returns `true` if a row was removed, `false` if no row matched.
     *
     * @remarks
     * Permissions referenced by a row in `role_permissions` cannot be
     * deleted; the database raises a foreign-key violation (`SQLSTATE
     * 23503`) which the service maps to a {@link ConflictError}.
     */
    async delete(id: number): Promise<boolean> {
        const result = await this.query(
            'DELETE FROM permissions WHERE permission_id = $1',
            [id]
        );
        return (result.rowCount ?? 0) > 0;
    }
}