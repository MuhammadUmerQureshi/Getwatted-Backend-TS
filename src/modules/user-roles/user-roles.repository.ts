/**
 * Database access layer for the user-roles module.
 *
 * @remarks
 * The repository is the only place in the module that issues SQL. It
 * exposes typed CRUD operations against the `user_roles` table and
 * hides connection-pool / parameter-binding mechanics from the service
 * layer.
 *
 * The class extends {@link BaseRepository} which provides the
 * underlying `query` helper bound to the request-scoped `pg.Pool`.
 *
 * @packageDocumentation
 */

import { BaseRepository } from '../../database/base.repository.js';
import type { UserRole, CreateUserRole, UpdateUserRole } from './user-roles.types.js';

/**
 * CRUD repository for the `user_roles` table.
 *
 * @remarks
 * Repository methods return raw rows and never throw business-level
 * errors; mapping not-found rows or unique/FK-violation codes to HTTP
 * errors is the responsibility of
 * {@link ../user-roles.service.js | UserRolesService}.
 */
export class UserRolesRepository extends BaseRepository {
    /**
     * Fetch every user role, ordered by primary key.
     *
     * @returns All rows in the `user_roles` table.
     *
     * @remarks
     * Stable ordering by `user_role_id` keeps list responses
     * deterministic for clients and tests. The catalogue is small
     * enough that pagination is unnecessary.
     */
    async findAll(): Promise<UserRole[]> {
        const result = await this.query<UserRole>(
            'SELECT * FROM user_roles ORDER BY user_role_id'
        );
        return result.rows;
    }

    /**
     * Look up a single user role by primary key.
     *
     * @param id - Surrogate `user_role_id` to search for.
     * @returns The matching {@link UserRole}, or `null` if no row exists.
     */
    async findById(id: number): Promise<UserRole | null> {
        const result = await this.query<UserRole>(
            'SELECT * FROM user_roles WHERE user_role_id = $1',
            [id]
        );
        return result.rows[0] ?? null;
    }

    /**
     * Insert a new row into the `user_roles` table.
     *
     * @param body - Validated {@link CreateUserRole} payload.
     * @returns The freshly inserted row, including the database-assigned
     *          `user_role_id` and timestamps.
     *
     * @remarks
     * The `user_role_name` unique constraint raises a Postgres unique
     * violation (`SQLSTATE 23505`) on duplicates; the service layer
     * catches that and re-throws a {@link ConflictError}.
     */
    async create(body: CreateUserRole): Promise<UserRole> {
        const result = await this.query<UserRole>(
            `INSERT INTO user_roles (user_role_name, user_role_level, role_scope)
             VALUES ($1, $2, $3)
             RETURNING *`,
            [body.user_role_name, body.user_role_level, body.role_scope]
        );
        return result.rows[0];
    }

    /**
     * Apply a partial update to a user role.
     *
     * @param id - Surrogate `user_role_id` of the row to update.
     * @param body - Subset of mutable fields to write. Fields omitted
     *               from `body` are left at their current values.
     * @returns The updated row, or `null` if no row matched the
     *          supplied id. When `body` is empty, the existing row is
     *          returned unchanged.
     *
     * @remarks
     * The dynamic `SET` list is built from whichever fields are present
     * on `body`, then `updated_at = NOW()` is appended so every
     * non-empty update bumps the timestamp. Like
     * {@link UserRolesRepository.create}, a duplicate
     * `user_role_name` surfaces as a Postgres `23505` and is mapped to
     * a {@link ConflictError} by the service.
     */
    async update(id: number, body: UpdateUserRole): Promise<UserRole | null> {
        const fields: string[] = [];
        const values: unknown[] = [];
        let paramIndex = 1;

        if (body.user_role_name !== undefined) {
            fields.push(`user_role_name = $${paramIndex++}`);
            values.push(body.user_role_name);
        }
        if (body.user_role_level !== undefined) {
            fields.push(`user_role_level = $${paramIndex++}`);
            values.push(body.user_role_level);
        }
        if (body.role_scope !== undefined) {
            fields.push(`role_scope = $${paramIndex++}`);
            values.push(body.role_scope);
        }

        if (fields.length === 0) return this.findById(id);

        fields.push('updated_at = NOW()');
        values.push(id);

        const result = await this.query<UserRole>(
            `UPDATE user_roles SET ${fields.join(', ')} WHERE user_role_id = $${paramIndex} RETURNING *`,
            values
        );
        return result.rows[0] ?? null;
    }

    /**
     * Delete a user role by primary key.
     *
     * @param id - Surrogate `user_role_id` of the row to delete.
     * @returns `true` if a row was removed, `false` if no row matched.
     *
     * @remarks
     * Rows referenced by `users.user_role_id` or
     * `role_permissions.user_role_id` cannot be deleted; the database
     * raises a foreign-key violation (`SQLSTATE 23503`) which the
     * service maps to a {@link ConflictError}.
     */
    async delete(id: number): Promise<boolean> {
        const result = await this.query(
            'DELETE FROM user_roles WHERE user_role_id = $1',
            [id]
        );
        return (result.rowCount ?? 0) > 0;
    }
}