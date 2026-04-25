/**
 * Database access layer for the users module.
 *
 * @remarks
 * The repository is the only place in the module that issues SQL. Every
 * read joins against `user_roles` and (left-)joins against `companies`
 * so callers receive the resolved `user_role_name` and `company_name`
 * alongside the raw foreign keys, avoiding N+1 lookups in the service.
 *
 * It is paired in {@link UsersService} with a {@link DriversRepository}
 * because changing a user's role into or out of `driver` requires
 * inserting or removing a `drivers` row in the same logical operation.
 *
 * @packageDocumentation
 */

import { BaseRepository } from '../../database/base.repository.js';
import type { User, UpdateUserBody } from './users.types.js';

/**
 * Shared SELECT used by every read path.
 *
 * @remarks
 * - `JOIN user_roles` is inner because every user must have a role.
 * - `LEFT JOIN companies` is outer because `super_admin` users have a
 *   `null` `user_company_id` and would otherwise be filtered out.
 */
const JOIN_QUERY = `
    SELECT
        u.user_id, u.user_role_id, u.user_first_name, u.user_last_name,
        u.user_email, u.user_phone, u.user_company_id,
        u.created_at, u.updated_at,
        ur.user_role_name,
        c.company_name
    FROM users u
    JOIN user_roles ur ON ur.user_role_id = u.user_role_id
    LEFT JOIN companies c ON c.company_id = u.user_company_id
`;

/**
 * CRUD repository for the `users` table.
 *
 * @remarks
 * Repository methods return raw rows and never throw business-level
 * errors; mapping not-found rows or unique-violation codes to HTTP
 * errors is the responsibility of {@link UsersService}.
 */
export class UsersRepository extends BaseRepository {
    /**
     * Fetch every user, ordered by creation time.
     *
     * @returns All users with role and company display fields resolved.
     */
    async findAll(): Promise<User[]> {
        const result = await this.query<User>(`${JOIN_QUERY} ORDER BY u.created_at`);
        return result.rows;
    }

    /**
     * Fetch every user belonging to a given company.
     *
     * @param companyId - Tenant id to filter by.
     * @returns All users whose `user_company_id` matches `companyId`.
     */
    async findByCompanyId(companyId: number): Promise<User[]> {
        const result = await this.query<User>(
            `${JOIN_QUERY} WHERE u.user_company_id = $1 ORDER BY u.created_at`,
            [companyId]
        );
        return result.rows;
    }

    /**
     * Look up a single user by primary key (UUID).
     *
     * @param id - The Keycloak user id.
     * @returns The matching {@link User}, or `null` if no row exists.
     */
    async findById(id: string): Promise<User | null> {
        const result = await this.query<User>(
            `${JOIN_QUERY} WHERE u.user_id = $1`,
            [id]
        );
        return result.rows[0] ?? null;
    }

    /**
     * Insert a new row into the `users` table.
     *
     * @param userId - UUID minted by Keycloak; becomes the Postgres primary key.
     * @param userRoleId - Foreign key into `user_roles`.
     * @param companyId - Owning tenant; pass `null` for `super_admin`.
     * @param firstName - Optional given name.
     * @param lastName - Optional family name.
     * @param email - Optional email; if present, must be unique across the table.
     * @param phone - Optional phone number.
     * @returns The freshly inserted row, fetched via {@link UsersRepository.findById}
     *          so the response includes the joined display fields.
     *
     * @remarks
     * The two-step "INSERT then re-SELECT" pattern is intentional: the
     * `RETURNING *` clause cannot reach the joined `user_roles` and
     * `companies` rows, so we follow the insert with a join read.
     *
     * A duplicate email raises Postgres unique violation `23505`; the
     * service maps it to {@link ConflictError}. A bad foreign key (role
     * or company id that doesn't exist) raises `23503`; the service maps
     * it to {@link NotFoundError}.
     */
    async create(
        userId: string,
        userRoleId: number,
        companyId: number | null,
        firstName?: string,
        lastName?: string,
        email?: string,
        phone?: string
    ): Promise<User> {
        const result = await this.query<{ user_id: string }>(
            `INSERT INTO users (user_id, user_role_id, user_company_id, user_first_name, user_last_name, user_email, user_phone)
             VALUES ($1, $2, $3, $4, $5, $6, $7)
             RETURNING user_id`,
            [userId, userRoleId, companyId ?? null, firstName ?? null, lastName ?? null, email ?? null, phone ?? null]
        );
        return this.findById(result.rows[0].user_id) as Promise<User>;
    }

    /**
     * Apply a partial update to a user row.
     *
     * @param id - UUID of the user to update.
     * @param fields - Subset of {@link UpdateUserBody} fields to write.
     *                 Keys that are `undefined` are skipped.
     * @returns The updated row (re-fetched with joins), or `null` if no
     *          row matched the supplied id.
     *
     * @remarks
     * The SQL is constructed dynamically so only the supplied columns
     * appear in the `SET` clause. `updated_at` is always refreshed to
     * `NOW()`. Parameter binding is index-based (`$1`, `$2`, …) so the
     * query is safe from SQL injection despite the dynamic concatenation.
     *
     * Like {@link UsersRepository.create}, the call uses a follow-up
     * `findById` to return the row with joined display fields rather than
     * a raw `RETURNING *`.
     */
    async update(id: string, fields: UpdateUserBody): Promise<User | null> {
        const setClauses: string[] = [];
        const values: unknown[] = [];
        let idx = 1;

        if (fields.user_role_id !== undefined) { setClauses.push(`user_role_id = $${idx++}`); values.push(fields.user_role_id); }
        if (fields.user_first_name !== undefined) { setClauses.push(`user_first_name = $${idx++}`); values.push(fields.user_first_name); }
        if (fields.user_last_name !== undefined) { setClauses.push(`user_last_name = $${idx++}`); values.push(fields.user_last_name); }
        if (fields.user_email !== undefined) { setClauses.push(`user_email = $${idx++}`); values.push(fields.user_email); }
        if (fields.user_phone !== undefined) { setClauses.push(`user_phone = $${idx++}`); values.push(fields.user_phone); }
        if (fields.user_company_id !== undefined) { setClauses.push(`user_company_id = $${idx++}`); values.push(fields.user_company_id); }

        setClauses.push(`updated_at = NOW()`);
        values.push(id);

        await this.query(
            `UPDATE users SET ${setClauses.join(', ')} WHERE user_id = $${idx}`,
            values
        );
        return this.findById(id);
    }

    /**
     * Delete a user row by primary key.
     *
     * @param id - UUID of the user to delete.
     * @returns `true` if a row was removed, `false` if no row matched.
     *
     * @remarks
     * Foreign-key constraints into `users` (e.g. `drivers`) are
     * `ON DELETE RESTRICT`, so dependent rows must be removed before this
     * call. The service handles the `drivers` cleanup explicitly via
     * {@link DriversRepository}.
     */
    async delete(id: string): Promise<boolean> {
        const result = await this.query(
            'DELETE FROM users WHERE user_id = $1',
            [id]
        );
        return (result.rowCount ?? 0) > 0;
    }

    /**
     * Resolve a role id to its human-readable name.
     *
     * @param roleId - Foreign key into `user_roles`.
     * @returns The matching `user_role_name`, or `null` if no row exists.
     *
     * @remarks
     * Used by the service to (a) reject role ids that don't exist and
     * (b) compare against the literal string `'driver'` when deciding
     * whether to insert/remove a `drivers` row alongside the user
     * mutation.
     */
    async findRoleNameById(roleId: number): Promise<string | null> {
        const result = await this.query<{ user_role_name: string }>(
            'SELECT user_role_name FROM user_roles WHERE user_role_id = $1',
            [roleId]
        );
        return result.rows[0]?.user_role_name ?? null;
    }

    /**
     * Fetch the `company_enabled` flag for a given company.
     *
     * @param companyId - Tenant id to look up.
     * @returns `true`/`false` per the column, or `null` if no company exists.
     *
     * @remarks
     * Used by the service to gate user mutations on the target company
     * being enabled, without having to pull the full company row.
     */
    async findCompanyEnabledById(companyId: number): Promise<boolean | null> {
        const result = await this.query<{ company_enabled: boolean }>(
            'SELECT company_enabled FROM companies WHERE company_id = $1',
            [companyId]
        );
        return result.rows[0]?.company_enabled ?? null;
    }
}