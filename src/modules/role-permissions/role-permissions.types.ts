/**
 * TypeScript type definitions for the role-permissions module.
 *
 * @remarks
 * These interfaces mirror the JSON Schemas in
 * {@link ../role-permissions.schema.js | role-permissions.schema.ts} and
 * the join projection produced by the repository's `findAll` /
 * `findById` queries (NOT the raw `role_permissions` table — the
 * `user_role_name` and `permission_key` columns come from joined rows).
 * Hand-maintained — the two must stay in lock-step or response
 * validation will start emitting silent 500s.
 *
 * Role-permissions are a **system-level** resource (not tenant-scoped):
 * a single grant of a {@link ./permissions.types.js | Permission} to a
 * {@link ./user-roles.types.js | UserRole}. The routes are gated by the
 * `super_admin` role rather than per-resource permission grants, so
 * there is no `enforceScope` helper in the service.
 *
 * @packageDocumentation
 */

/**
 * Full row shape returned by the role-permissions read endpoints.
 *
 * @remarks
 * The `user_role_name` and `permission_key` fields are denormalised
 * read-side conveniences populated by joining `user_roles` and
 * `permissions`. The underlying `role_permissions` table only stores
 * `(role_permission_id, user_role_id, permission_id)`.
 */
export interface RolePermission {
    role_permission_id: number;
    user_role_id: number;
    permission_id: number;
    user_role_name: string;
    permission_key: string;
}

/**
 * Request payload for `POST /role-permissions`.
 *
 * @remarks
 * Both ids must reference existing rows in `user_roles` and
 * `permissions` respectively; foreign-key violations from the database
 * are mapped to a {@link NotFoundError} by the service so the client
 * sees a 404 rather than a 500.
 */
export interface CreateRolePermission {
    user_role_id: number;
    permission_id: number;
}