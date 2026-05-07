/**
 * Service layer for the user-roles module.
 *
 * @remarks
 * Owns business logic for the user-role resource: short-circuiting
 * empty `update` payloads and translating Postgres error codes
 * (unique violation, foreign-key violation) into the service's domain
 * error hierarchy.
 *
 * User roles are a **system-level** resource — the routes are gated by
 * the `super_admin` role, not per-tenant permission grants — so there
 * is no `enforceScope` helper here. Compare with
 * {@link ../companies.service.js | CompaniesService}, which scopes by
 * `company_id`.
 *
 * Controllers delegate to a fresh {@link UserRolesService} instance
 * per request, constructed with the request-scoped `pg.Pool` so the
 * underlying repository inherits the same connection pool.
 *
 * @packageDocumentation
 */

import type { Pool } from 'pg';
import { UserRolesRepository } from './user-roles.repository.js';
import type { UserRole, CreateUserRole, UpdateUserRole } from './user-roles.types.js';
import { NotFoundError } from '../../errors/http-errors.js';
import { mapDbError } from '../../errors/db-error-mapper.js';
import { createLogger } from '../../logger/index.js';

/**
 * Module-scoped logger. Tagging entries with `user-roles.service`
 * makes it easy to grep role-related failures out of the aggregated
 * log stream.
 */
const log = createLogger('user-roles.service');

/**
 * Business logic for the user-role resource.
 *
 * @remarks
 * Stateless aside from its bound {@link UserRolesRepository}; safe to
 * instantiate per request. All mutation methods translate database-level
 * errors into the project's HTTP error hierarchy so controllers can
 * rely on consistent error semantics.
 */
export class UserRolesService {
    private readonly repo: UserRolesRepository;

    /**
     * @param pool - Request-scoped Postgres pool, normally `request.server.db`.
     */
    constructor(pool: Pool) {
        this.repo = new UserRolesRepository(pool);
    }

    /**
     * List every user role in the system.
     *
     * @returns All rows in the `user_roles` table, ordered by
     *          `user_role_id`.
     *
     * @remarks
     * User roles are system-level; there is no tenant filtering.
     * Access is gated by the `super_admin` role at the route layer.
     */
    async getAll(): Promise<UserRole[]> {
        return this.repo.findAll();
    }

    /**
     * Look up a single user role by id.
     *
     * @param id - `user_role_id` requested in the URL.
     * @returns The matching {@link UserRole}.
     *
     * @throws {@link NotFoundError} When the row does not exist.
     */
    async getById(id: number): Promise<UserRole> {
        const role = await this.repo.findById(id);
        if (!role) throw new NotFoundError(`User role ${id} not found`);
        return role;
    }

    /**
     * Create a new user role.
     *
     * @param body - Validated {@link CreateUserRole} payload.
     * @returns The freshly inserted {@link UserRole}, including
     *          database-assigned timestamps.
     *
     * @throws {@link ConflictError} When a role with the same
     *         `user_role_name` already exists. Translation handled by
     *         {@link mapDbError} (Postgres unique violation `23505`).
     */
    async create(body: CreateUserRole): Promise<UserRole> {
        try {
            return await this.repo.create(body);
        } catch (err: unknown) {
            log.error({ err }, 'Failed to create user role');
            mapDbError(err, {
                resource: 'User role',
                conflict: { unique: `Role name '${body.user_role_name}' already exists` },
            });
        }
    }

    /**
     * Apply a partial update to an existing user role.
     *
     * @param id - `user_role_id` of the row to update.
     * @param body - Subset of {@link UpdateUserRole} fields to write.
     * @returns The updated {@link UserRole} row, or — when `body` has no
     *          fields set — the existing row unchanged.
     *
     * @throws {@link NotFoundError} When the row does not exist.
     * @throws {@link ConflictError} When renaming the role collides
     *         with another existing `user_role_name`. Translation
     *         handled by {@link mapDbError}.
     */
    async update(id: number, body: UpdateUserRole): Promise<UserRole> {
        let updated: UserRole | null;
        try {
            updated = await this.repo.update(id, body);
        } catch (err: unknown) {
            log.error({ err }, 'Failed to update user role');
            mapDbError(err, {
                resource: 'User role',
                conflict: {
                    unique: body.user_role_name
                        ? `Role name '${body.user_role_name}' already exists`
                        : 'User role already exists',
                },
            });
        }
        if (!updated) throw new NotFoundError(`User role ${id} not found`);
        return updated;
    }

    /**
     * Delete a user role.
     *
     * @param id - `user_role_id` of the row to remove.
     * @returns Resolves with no value on success.
     *
     * @throws {@link NotFoundError} When no row matched the supplied id.
     * @throws {@link ConflictError} When dependent rows in `users` or
     *         `role_permissions` still reference the role. Translation
     *         handled by {@link mapDbError} (Postgres foreign-key
     *         violation `23503`); the caller must reassign or remove
     *         those grants first.
     */
    async delete(id: number): Promise<void> {
        let deleted: boolean;
        try {
            deleted = await this.repo.delete(id);
        } catch (err: unknown) {
            log.error({ err }, 'Failed to delete user role');
            mapDbError(err, {
                resource: 'User role',
                conflict: {
                    foreignKey:
                        'User role is assigned to users or referenced by role permissions and cannot be deleted',
                },
            });
        }
        if (!deleted) throw new NotFoundError(`User role ${id} not found`);
    }
}