/**
 * Fastify JSON Schemas for the user-roles module.
 *
 * @remarks
 * Every schema in this file feeds two systems at once:
 *
 * 1. Fastify's request/response validation pipeline (rejects malformed
 *    inputs before they reach the controller; coerces `params.id` to
 *    `number`).
 * 2. `@fastify/swagger`, which scrapes the schemas under the
 *    `User Roles` tag to render the `/docs` OpenAPI page.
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
 * in {@link ./user-roles.types.js | user-roles.types.ts}; a mismatch
 * surfaces as a 500 from response validation rather than a compile-time
 * error.
 *
 * Every endpoint declares `security: [{ bearerAuth: [] }]` because the
 * routes mount inside the authenticated scope and demand a JWT.
 *
 * @packageDocumentation
 */

import { requestEnvelope, responseEnvelope } from '../../schemas/common.schema.js';

/**
 * Allowed values for {@link UserRole.role_scope}. Kept in one place so
 * schema and types can't drift.
 */
const roleScopeEnum = ['system', 'tenant'] as const;

/**
 * JSON Schema for the {@link UserRole} read shape.
 */
const userRoleObject = {
    type: 'object',
    properties: {
        user_role_id: { type: 'integer' },
        user_role_name: { type: 'string' },
        user_role_level: { type: 'integer' },
        role_scope: { type: 'string', enum: roleScopeEnum },
        created_at: { type: 'string' },
        updated_at: { type: 'string' },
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
 * Schema for `GET /user-roles` — list every role.
 */
export const getUserRolesSchema = {
    tags: ['User Roles'],
    security,
    response: {
        200: responseEnvelope({ type: 'array', items: userRoleObject }),
    },
};

/**
 * Schema for `GET /user-roles/:id` — fetch one role by id.
 */
export const getUserRoleSchema = {
    tags: ['User Roles'],
    security,
    params: idParam,
    response: {
        200: responseEnvelope(userRoleObject),
    },
};

/**
 * Schema for `POST /user-roles` — create a new role.
 *
 * @remarks
 * `user_role_name` is unique at the database level; the service maps
 * the resulting Postgres unique violation to a 409 with a
 * field-specific message.
 */
export const postUserRoleSchema = {
    tags: ['User Roles'],
    security,
    body: requestEnvelope({
        type: 'object',
        required: ['user_role_name', 'user_role_level', 'role_scope'],
        properties: {
            user_role_name: { type: 'string' },
            user_role_level: { type: 'integer' },
            role_scope: { type: 'string', enum: roleScopeEnum },
        },
    }),
    response: {
        201: responseEnvelope(userRoleObject),
    },
};

/**
 * Schema for `PUT /user-roles/:id` — partial update.
 *
 * @remarks
 * Every field is optional. Sending an empty body returns the existing
 * row unchanged.
 */
export const putUserRoleSchema = {
    tags: ['User Roles'],
    security,
    params: idParam,
    body: requestEnvelope({
        type: 'object',
        properties: {
            user_role_name: { type: 'string' },
            user_role_level: { type: 'integer' },
            role_scope: { type: 'string', enum: roleScopeEnum },
        },
    }),
    response: {
        200: responseEnvelope(userRoleObject),
    },
};

/**
 * Schema for `DELETE /user-roles/:id`.
 */
export const deleteUserRoleSchema = {
    tags: ['User Roles'],
    security,
    params: idParam,
    response: {
        200: responseEnvelope({ type: 'object' }),
    },
};