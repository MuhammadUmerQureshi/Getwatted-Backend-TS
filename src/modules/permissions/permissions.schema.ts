/**
 * JSON Schema definitions for the permissions module.
 *
 * @remarks
 * These schemas power two distinct layers at once:
 *
 * - **Runtime validation** — Fastify compiles them with Ajv and rejects
 *   malformed requests before the handler runs.
 * - **OpenAPI documentation** — `@fastify/swagger` lifts them straight
 *   into the spec served at `/docs`.
 *
 * Field shapes here must stay in lock-step with the TypeScript types in
 * {@link ../permissions.types.js | permissions.types.ts}; drift between
 * the two causes silent 500s when the service returns data that fails
 * response validation.
 *
 * Every schema is tagged `Permissions` so Swagger UI groups them
 * together, and every schema declares `bearerAuth` so the spec
 * advertises that the endpoints require an authenticated request.
 *
 * @packageDocumentation
 */

import { requestEnvelope, responseEnvelope } from '../../schemas/common.schema.js';

/**
 * Allowed values for the `operation` column. Mirrors the `Permission`
 * type and the database `CHECK` constraint.
 */
const operationEnum = ['create', 'read', 'update', 'delete'];

/**
 * JSON Schema mirror of {@link Permission}.
 *
 * @remarks
 * `permission_key` is a denormalised `${resource_name}:${operation}`
 * convenience field that the service layer keeps in sync on every
 * mutation. The combination must be unique.
 */
const permissionObject = {
    type: 'object',
    properties: {
        permission_id: { type: 'integer' },
        resource_name: { type: 'string' },
        operation: { type: 'string', enum: operationEnum },
        permission_key: { type: 'string' },
    },
};

/**
 * Schema for the `:id` URL parameter shared by single-resource routes.
 */
const idParam = {
    type: 'object',
    required: ['id'],
    properties: { id: { type: 'integer' } },
};

/**
 * Bearer-token security requirement applied to every route in the module.
 */
const security = [{ bearerAuth: [] }];

/**
 * Fastify route schema for `GET /permissions`.
 *
 * @remarks
 * No body, no params. Returns every permission in the catalogue;
 * permissions are system-level so there is no tenant filtering.
 */
export const getPermissionsSchema = {
    tags: ['Permissions'],
    security,
    response: {
        200: responseEnvelope({ type: 'array', items: permissionObject }),
    },
};

/**
 * Fastify route schema for `GET /permissions/:id`.
 */
export const getPermissionSchema = {
    tags: ['Permissions'],
    security,
    params: idParam,
    response: {
        200: responseEnvelope(permissionObject),
    },
};

/**
 * Fastify route schema for `POST /permissions`.
 *
 * @remarks
 * `permission_key` is computed by the service from
 * `${resource_name}:${operation}` and is therefore not accepted in the
 * request body. A duplicate `(resource_name, operation)` pair raises a
 * Postgres unique violation that maps to `409 Conflict`.
 */
export const postPermissionSchema = {
    tags: ['Permissions'],
    security,
    body: requestEnvelope({
        type: 'object',
        required: ['resource_name', 'operation'],
        properties: {
            resource_name: { type: 'string', minLength: 1 },
            operation: { type: 'string', enum: operationEnum },
        },
    }),
    response: {
        201: responseEnvelope(permissionObject),
    },
};

/**
 * Fastify route schema for `PUT /permissions/:id`.
 *
 * @remarks
 * Both fields are optional. The service preserves the existing value
 * for any field omitted from the body and always recomputes
 * `permission_key` to keep it consistent with the resource/operation.
 */
export const putPermissionSchema = {
    tags: ['Permissions'],
    security,
    params: idParam,
    body: requestEnvelope({
        type: 'object',
        properties: {
            resource_name: { type: 'string', minLength: 1 },
            operation: { type: 'string', enum: operationEnum },
        },
    }),
    response: {
        200: responseEnvelope(permissionObject),
    },
};

/**
 * Fastify route schema for `DELETE /permissions/:id`.
 *
 * @remarks
 * On success returns `200` with an empty `data` object. The service
 * rejects deletion when the permission is still referenced by a row in
 * `role_permissions` (Postgres foreign-key violation `23503` →
 * `409 Conflict`).
 */
export const deletePermissionSchema = {
    tags: ['Permissions'],
    security,
    params: idParam,
    response: {
        200: responseEnvelope({ type: 'object' }),
    },
};