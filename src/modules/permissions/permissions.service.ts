/**
 * Service layer for the permissions module.
 *
 * @remarks
 * Owns all business logic for the permission resource: composing the
 * denormalised `permission_key` from `resource_name` and `operation`,
 * mapping repository return values into HTTP errors, and translating
 * Postgres error codes (unique violation, foreign-key violation) into
 * the service's domain error hierarchy.
 *
 * Permissions are a **system-level** resource — the routes are gated
 * by the `super_admin` role, not per-tenant permission grants — so
 * there is no `enforceScope` helper here. Compare with
 * {@link ../companies.service.js | CompaniesService}, which scopes by
 * `company_id`.
 *
 * Controllers delegate to a fresh {@link PermissionsService} instance
 * per request, constructed with the request-scoped `pg.Pool` so the
 * underlying repository inherits the same connection pool.
 *
 * @packageDocumentation
 */

import type { Pool } from 'pg';
import { PermissionsRepository } from './permissions.repository.js';
import type { Permission, CreatePermission, UpdatePermission } from './permissions.types.js';
import { NotFoundError } from '../../errors/http-errors.js';
import { mapDbError } from '../../errors/db-error-mapper.js';
import { createLogger } from '../../logger/index.js';

/**
 * Module-scoped logger. Tagging entries with `permissions.service`
 * makes it easy to grep permission-related failures out of the
 * aggregated log stream.
 */
const log = createLogger('permissions.service');

/**
 * Business logic for the permission resource.
 *
 * @remarks
 * Stateless aside from its bound {@link PermissionsRepository}; safe to
 * instantiate per request. All mutation methods translate database-level
 * errors into the project's HTTP error hierarchy so controllers can
 * rely on consistent error semantics.
 */
export class PermissionsService {
    private readonly repo: PermissionsRepository;

    /**
     * @param pool - Request-scoped Postgres pool, normally `request.server.db`.
     */
    constructor(pool: Pool) {
        this.repo = new PermissionsRepository(pool);
    }

    /**
     * List every permission in the catalogue.
     *
     * @returns All rows in the `permissions` table.
     *
     * @remarks
     * Permissions are system-level; there is no tenant filtering.
     * Access is gated by the `super_admin` role at the route layer.
     */
    async getAll(): Promise<Permission[]> {
        return this.repo.findAll();
    }

    /**
     * Look up a single permission by id.
     *
     * @param id - `permission_id` requested in the URL.
     * @returns The matching {@link Permission}.
     *
     * @throws {@link NotFoundError} When the row does not exist.
     */
    async getById(id: number): Promise<Permission> {
        const permission = await this.repo.findById(id);
        if (!permission) throw new NotFoundError(`Permission ${id} not found`);
        return permission;
    }

    /**
     * Create a new permission.
     *
     * @param body - Validated {@link CreatePermission} payload.
     * @returns The freshly inserted {@link Permission}, including the
     *          database-assigned `permission_id`.
     *
     * @remarks
     * `permission_key` is computed here as
     * `${resource_name}:${operation}` so the column stays consistent
     * with the source columns and callers don't have to supply it.
     *
     * @throws {@link ConflictError} When a permission with the same
     *         `(resource_name, operation)` pair already exists.
     *         Translation handled by {@link mapDbError} (Postgres
     *         unique violation `23505`).
     */
    async create(body: CreatePermission): Promise<Permission> {
        const permissionKey = `${body.resource_name}:${body.operation}`;
        try {
            return await this.repo.create(body.resource_name, body.operation, permissionKey);
        } catch (err: unknown) {
            log.error({ err }, 'Failed to create permission');
            mapDbError(err, {
                resource: 'Permission',
                conflict: { unique: `Permission '${permissionKey}' already exists` },
            });
        }
    }

    /**
     * Apply a partial update to an existing permission.
     *
     * @param id - `permission_id` of the row to update.
     * @param body - Subset of {@link UpdatePermission} fields to write.
     * @returns The updated {@link Permission} row, or — when `body` has
     *          no fields set — the existing row unchanged.
     *
     * @remarks
     * Either field may be omitted; the existing column value is used
     * as the substitute. `permission_key` is always recomputed from
     * the resolved `resource_name` and `operation`.
     *
     * @throws {@link NotFoundError} When the row does not exist before
     *         or after the update (the second check guards against a
     *         delete racing the update).
     * @throws {@link ConflictError} When the resolved
     *         `(resource_name, operation)` pair collides with another
     *         existing permission. Translation handled by
     *         {@link mapDbError} (Postgres unique violation `23505`).
     */
    async update(id: number, body: UpdatePermission): Promise<Permission> {
        if (body.resource_name === undefined && body.operation === undefined) {
            return this.getById(id);
        }

        const existing = await this.repo.findById(id);
        if (!existing) throw new NotFoundError(`Permission ${id} not found`);

        const newResourceName = body.resource_name ?? existing.resource_name;
        const newOperation = body.operation ?? existing.operation;
        const newPermissionKey = `${newResourceName}:${newOperation}`;

        let updated: Permission | null;
        try {
            updated = await this.repo.update(id, newResourceName, newOperation, newPermissionKey);
        } catch (err: unknown) {
            log.error({ err }, 'Failed to update permission');
            mapDbError(err, {
                resource: 'Permission',
                conflict: { unique: `Permission '${newPermissionKey}' already exists` },
            });
        }
        if (!updated) throw new NotFoundError(`Permission ${id} not found`);
        return updated;
    }

    /**
     * Delete a permission.
     *
     * @param id - `permission_id` of the row to remove.
     * @returns Resolves with no value on success.
     *
     * @throws {@link NotFoundError} When no row matched the supplied id.
     * @throws {@link ConflictError} When dependent rows in
     *         `role_permissions` still reference the permission.
     *         Translation handled by {@link mapDbError} (Postgres
     *         foreign-key violation `23503`); the caller must remove
     *         those grants first.
     */
    async delete(id: number): Promise<void> {
        let deleted: boolean;
        try {
            deleted = await this.repo.delete(id);
        } catch (err: unknown) {
            log.error({ err }, 'Failed to delete permission');
            mapDbError(err, {
                resource: 'Permission',
                conflict: { foreignKey: 'Permission is granted to one or more roles and cannot be deleted' },
            });
        }
        if (!deleted) throw new NotFoundError(`Permission ${id} not found`);
    }
}