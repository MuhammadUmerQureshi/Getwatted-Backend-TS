/**
 * JSON Schema definitions for the users module.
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
 * {@link ../users.types.js | users.types.ts}; drift between the two
 * causes silent 500s when the service returns data that fails response
 * validation.
 *
 * Every schema is tagged `Users` for Swagger UI grouping, and every
 * schema declares `bearerAuth` to advertise the authentication
 * requirement.
 *
 * @packageDocumentation
 */

import { responseEnvelope, requestEnvelope } from '../../schemas/common.schema.js';

/**
 * JSON Schema mirror of {@link User}.
 *
 * @remarks
 * Includes the joined display fields (`user_role_name`, `company_name`)
 * the repository emits alongside the raw foreign keys.
 */
const userObject = {
    type: 'object',
    properties: {
        user_id: { type: 'string' },
        user_role_id: { type: 'integer' },
        user_first_name: { type: 'string', nullable: true },
        user_last_name: { type: 'string', nullable: true },
        user_email: { type: 'string', nullable: true },
        user_phone: { type: 'string', nullable: true },
        user_company_id: { type: 'integer', nullable: true },
        user_role_name: { type: 'string' },
        company_name: { type: 'string', nullable: true },
        created_at: { type: 'string' },
        updated_at: { type: 'string' },
    },
};

/**
 * Schema for the `:id` URL parameter shared by single-resource routes.
 *
 * @remarks
 * Unlike most other modules, the `id` is a **string** (UUID) because user
 * ids are minted by Keycloak rather than auto-incremented by Postgres.
 */
const idParam = {
    type: 'object',
    required: ['id'],
    properties: { id: { type: 'string' } },
};

/**
 * Bearer-token security requirement applied to every route in the module.
 */
const security = [{ bearerAuth: [] }];

/**
 * Fastify route schema for `GET /users`.
 *
 * @remarks
 * No body, no params. Returns an array of {@link User}; the service
 * filters the array down to the caller's tenant unless they are
 * `super_admin`.
 */
export const getUsersSchema = {
    tags: ['Users'],
    security,
    response: {
        200: responseEnvelope({ type: 'array', items: userObject }),
    },
};

/**
 * Fastify route schema for `GET /users/:id`.
 */
export const getUserSchema = {
    tags: ['Users'],
    security,
    params: idParam,
    response: {
        200: responseEnvelope(userObject),
    },
};

/**
 * Fastify route schema for `POST /users`.
 *
 * @remarks
 * Required fields cover the minimum needed to provision an identity in
 * both Keycloak and Postgres:
 *
 * - `user_role_id` — application role; the service rejects the
 *   `super_admin` role at this endpoint.
 * - `user_email` — Keycloak username and login identifier.
 * - `password` — initial credential, ≥ 8 characters.
 * - `user_company_id` — owning tenant.
 *
 * Profile fields (`first_name`, `last_name`, `phone`) are optional.
 */
export const postUserSchema = {
    tags: ['Users'],
    security,
    body: requestEnvelope({
        type: 'object',
        required: ['user_role_id', 'user_email', 'password', 'user_company_id'],
        properties: {
            user_role_id: { type: 'integer' },
            user_first_name: { type: 'string' },
            user_last_name: { type: 'string' },
            user_email: { type: 'string', format: 'email' },
            user_phone: { type: 'string' },
            user_company_id: { type: 'integer' },
            password: { type: 'string', minLength: 8 },
        },
    }),
    response: {
        201: responseEnvelope(userObject),
    },
};

/**
 * Fastify route schema for `PUT /users/:id`.
 *
 * @remarks
 * Every field is optional — a partial update only writes the columns
 * present in the body. Note that `user_role_id` and `user_company_id`
 * are accepted by the schema but silently stripped by the service for
 * non-`super_admin` callers (see {@link UpdateUser}).
 *
 * `user_email` is **not** validated as an email format here so partial
 * updates that don't touch the field are not constrained — but the
 * underlying Keycloak update will reject malformed emails downstream.
 */
export const putUserSchema = {
    tags: ['Users'],
    security,
    params: idParam,
    body: requestEnvelope({
        type: 'object',
        properties: {
            user_role_id: { type: 'integer' },
            user_first_name: { type: 'string' },
            user_last_name: { type: 'string' },
            user_email: { type: 'string' },
            user_phone: { type: 'string' },
            user_company_id: { type: 'integer' },
        },
    }),
    response: {
        200: responseEnvelope(userObject),
    },
};

/**
 * Fastify route schema for `DELETE /users/:id`.
 *
 * @remarks
 * On success returns `200` with an empty `data` object. The service
 * removes the user from Keycloak first, then Postgres; failure modes
 * are mapped in {@link UsersService.delete}.
 */
export const deleteUserSchema = {
    tags: ['Users'],
    security,
    params: idParam,
    response: {
        200: responseEnvelope({ type: 'object' }),
    },
};
