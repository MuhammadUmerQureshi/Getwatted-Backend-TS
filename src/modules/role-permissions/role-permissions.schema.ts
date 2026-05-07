/**
 * Fastify JSON Schemas for the role-permissions module.
 *
 * @remarks
 * Every schema in this file feeds two systems at once:
 *
 * 1. Fastify's request/response validation pipeline (rejects malformed
 *    inputs before they reach the controller; coerces `params.id` to
 *    `number`).
 * 2. `@fastify/swagger`, which scrapes the schemas under the
 *    `Role Permissions` tag to render the `/docs` OpenAPI page.
 *
 * Body and response shapes are wrapped with the project-wide
 * {@link ../../schemas/common.schema.js | requestEnvelope} /
 * {@link ../../schemas/common.schema.js | responseEnvelope} helpers so
 * the `{ message?, request_info?, request_body }` and
 * `{ message, request_id, data }` envelopes stay byte-identical across
 * modules. **Do not** redefine the envelopes inline — divergences
 * silently break OpenAPI doc consistency.
 *
 * The schemas declared here must stay in lock-step with the interfaces
 * in {@link ./role-permissions.types.js | role-permissions.types.ts};
 * a mismatch surfaces as a 500 from response validation rather than a
 * compile-time error.
 *
 * Every endpoint declares `security: [{ bearerAuth: [] }]` because the
 * routes mount inside the authenticated scope and demand a JWT.
 *
 * @packageDocumentation
 */

import { requestEnvelope, responseEnvelope } from '../../schemas/common.schema.js';

/**
 * JSON Schema for the read-side {@link RolePermission} projection.
 * Includes the joined `user_role_name` and `permission_key` columns.
 */
const rolePermissionObject = {
    type: 'object',
    properties: {
        role_permission_id: { type: 'integer' },
        user_role_id: { type: 'integer' },
        permission_id: { type: 'integer' },
        user_role_name: { type: 'string' },
        permission_key: { type: 'string' },
    },
};

/**
 * Path parameter shape for `/:id` routes. Fastify coerces the captured
 * string to an integer before the handler runs.
 */
const idParam = {
    type: 'object',
    required: ['id'],
    properties: { id: { type: 'integer' } },
};

const security = [{ bearerAuth: [] }];

/**
 * Schema for `GET /role-permissions` — list every grant.
 */
export const getRolePermissionsSchema = {
    tags: ['Role Permissions'],
    security,
    response: {
        200: responseEnvelope({ type: 'array', items: rolePermissionObject }),
    },
};

/**
 * Schema for `GET /role-permissions/:id` — fetch one grant by id.
 */
export const getRolePermissionSchema = {
    tags: ['Role Permissions'],
    security,
    params: idParam,
    response: {
        200: responseEnvelope(rolePermissionObject),
    },
};

/**
 * Schema for `POST /role-permissions` — create a new grant linking a
 * user role to a permission.
 *
 * @remarks
 * Both ids are required. The service maps a Postgres unique violation
 * on the `(user_role_id, permission_id)` composite key to a 409, and a
 * foreign-key violation (one of the ids is unknown) to a 404.
 */
export const postRolePermissionSchema = {
    tags: ['Role Permissions'],
    security,
    body: requestEnvelope({
        type: 'object',
        required: ['user_role_id', 'permission_id'],
        properties: {
            user_role_id: { type: 'integer' },
            permission_id: { type: 'integer' },
        },
    }),
    response: {
        201: responseEnvelope(rolePermissionObject),
    },
};

/**
 * Schema for `DELETE /role-permissions/:id` — revoke a grant.
 */
export const deleteRolePermissionSchema = {
    tags: ['Role Permissions'],
    security,
    params: idParam,
    response: {
        200: responseEnvelope({ type: 'object' }),
    },
};