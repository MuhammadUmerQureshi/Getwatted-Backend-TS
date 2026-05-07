/**
 * TypeScript type definitions for the user-roles module.
 *
 * @remarks
 * These interfaces mirror the JSON Schemas in
 * {@link ../user-roles.schema.js | user-roles.schema.ts} and the
 * columns of the `user_roles` table. Hand-maintained — the two must
 * stay in lock-step or response validation will start emitting silent
 * 500s.
 *
 * User roles are a **system-level** resource (not tenant-scoped). The
 * routes are gated by the `super_admin` role rather than per-resource
 * permission grants, so there is no `enforceScope` helper in the
 * service.
 *
 * @packageDocumentation
 */

/**
 * Visibility of a role in the multi-tenant model. `system` roles
 * (e.g. `super_admin`) cross tenant boundaries; `tenant` roles
 * (e.g. `company_admin`, `driver`) only apply within a single
 * `company_id` and are filtered by the authorization layer.
 */
export type RoleScope = 'system' | 'tenant';

/**
 * Full row shape for the `user_roles` table.
 */
export interface UserRole {
    user_role_id: number;
    user_role_name: string;
    user_role_level: number;
    role_scope: RoleScope;
    created_at: string;
    updated_at: string;
}

/**
 * Request payload for `POST /user-roles`. All three fields are
 * required at the schema level.
 */
export interface CreateUserRole {
    user_role_name: string;
    user_role_level: number;
    role_scope: RoleScope;
}

/**
 * Request payload for `PUT /user-roles/:id`. Every field is optional;
 * any field omitted from the body is left unchanged at the database
 * level.
 */
export interface UpdateUserRole {
    user_role_name?: string;
    user_role_level?: number;
    role_scope?: RoleScope;
}