/**
 * TypeScript type definitions for the permissions module.
 *
 * @remarks
 * These interfaces mirror the JSON Schemas in
 * {@link ../permissions.schema.js | permissions.schema.ts} and the
 * columns of the `permissions` table. Hand-maintained — the two must
 * stay in lock-step or response validation will start emitting silent
 * 500s.
 *
 * Permissions are a **system-level** resource (not tenant-scoped). The
 * routes are gated by the `super_admin` role rather than per-resource
 * permission grants, so there is no `enforceScope` helper in the
 * service.
 *
 * @packageDocumentation
 */

/**
 * The CRUD operation a permission grants on its resource.
 */
export type Operation = 'create' | 'read' | 'update' | 'delete';

/**
 * Full row shape for the `permissions` table.
 *
 * @remarks
 * `permission_key` is a denormalised `${resource_name}:${operation}`
 * convenience field maintained by the service so callers (and the
 * authorization plugin) can match grants without re-concatenating.
 */
export interface Permission {
    permission_id: number;
    resource_name: string;
    operation: Operation;
    permission_key: string;
}

/**
 * Request payload for `POST /permissions`.
 */
export interface CreatePermission {
    resource_name: string;
    operation: Operation;
}

/**
 * Request payload for `PUT /permissions/:id`. Either field may be
 * omitted; the service substitutes the existing column value for any
 * field absent from the body.
 */
export interface UpdatePermission {
    resource_name?: string;
    operation?: Operation;
}