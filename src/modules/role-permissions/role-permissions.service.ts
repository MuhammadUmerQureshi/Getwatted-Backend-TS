/**
 * Service layer for the role-permissions module.
 *
 * @remarks
 * Owns the small amount of business logic required to manage grants of
 * a {@link ./permissions.types.js | Permission} to a
 * {@link ./user-roles.types.js | UserRole}: rehydrating the joined
 * read-side projection after an insert and translating Postgres error
 * codes (unique violation, foreign-key violation) into the service's
 * domain error hierarchy.
 *
 * Role-permissions are a **system-level** resource — the routes are
 * gated by the `super_admin` role, not per-tenant permission grants —
 * so there is no `enforceScope` helper here. Compare with
 * {@link ../companies.service.js | CompaniesService}, which scopes by
 * `company_id`.
 *
 * Controllers delegate to a fresh {@link RolePermissionsService}
 * instance per request, constructed with the request-scoped `pg.Pool`
 * so the underlying repository inherits the same connection pool.
 *
 * @packageDocumentation
 */

import type { Pool } from 'pg';
import { RolePermissionsRepository } from './role-permissions.repository.js';
import type { RolePermission, CreateRolePermission } from './role-permissions.types.js';
import { NotFoundError } from '../../errors/http-errors.js';
import { mapDbError } from '../../errors/db-error-mapper.js';
import { createLogger } from '../../logger/index.js';

/**
 * Module-scoped logger. Tagging entries with `role-permissions.service`
 * makes it easy to grep grant-related failures out of the aggregated
 * log stream.
 */
const log = createLogger('role-permissions.service');

/**
 * Business logic for the role-permission grant resource.
 *
 * @remarks
 * Stateless aside from its bound {@link RolePermissionsRepository};
 * safe to instantiate per request. All mutation methods translate
 * database-level errors into the project's HTTP error hierarchy so
 * controllers can rely on consistent error semantics.
 */
export class RolePermissionsService {
    private readonly repo: RolePermissionsRepository;

    /**
     * @param pool - Request-scoped Postgres pool, normally `request.server.db`.
     */
    constructor(pool: Pool) {
        this.repo = new RolePermissionsRepository(pool);
    }

    /**
     * List every role-permission grant in the system, with the joined
     * `user_role_name` and `permission_key` projections.
     *
     * @returns All grants, ordered by `role_permission_id`.
     *
     * @remarks
     * Role-permissions are system-level; there is no tenant filtering.
     * Access is gated by the `super_admin` role at the route layer.
     */
    async getAll(): Promise<RolePermission[]> {
        return this.repo.findAll();
    }

    /**
     * Look up a single role-permission grant by id.
     *
     * @param id - `role_permission_id` requested in the URL.
     * @returns The matching {@link RolePermission} with joined columns.
     *
     * @throws {@link NotFoundError} When the row does not exist.
     */
    async getById(id: number): Promise<RolePermission> {
        const rp = await this.repo.findById(id);
        if (!rp) throw new NotFoundError(`Role permission ${id} not found`);
        return rp;
    }

    /**
     * Create a new role-permission grant.
     *
     * @param body - Validated {@link CreateRolePermission} payload.
     * @returns The freshly inserted grant, including the joined
     *          `user_role_name` and `permission_key` projections.
     *
     * @remarks
     * The repository inserts and returns just the surrogate id; this
     * method then re-fetches via {@link RolePermissionsRepository.findById}
     * so the caller receives the fully-joined read-side shape.
     *
     * @throws {@link ConflictError} When a grant for the same
     *         `(user_role_id, permission_id)` pair already exists.
     *         Translation handled by {@link mapDbError} (Postgres
     *         unique violation `23505`).
     * @throws {@link NotFoundError} When `user_role_id` or
     *         `permission_id` doesn't reference an existing row.
     *         Translation handled by {@link mapDbError} (Postgres
     *         foreign-key violation `23503`); the configured
     *         `notFound` message overrides the default 409 mapping for
     *         FK violations on this resource.
     */
    async create(body: CreateRolePermission): Promise<RolePermission> {
        try {
            const id = await this.repo.create(body.user_role_id, body.permission_id);
            return (await this.repo.findById(id))!;
        } catch (err: unknown) {
            log.error({ err }, 'Failed to create role permission');
            mapDbError(err, {
                resource: 'Role permission',
                conflict: { unique: 'Assignment already exists' },
                notFound: { foreignKey: 'Role or permission not found' },
            });
        }
    }

    /**
     * Delete a role-permission grant.
     *
     * @param id - `role_permission_id` of the row to remove.
     * @returns Resolves with no value on success.
     *
     * @throws {@link NotFoundError} When no row matched the supplied id.
     */
    async delete(id: number): Promise<void> {
        const deleted = await this.repo.delete(id);
        if (!deleted) throw new NotFoundError(`Role permission ${id} not found`);
    }
}