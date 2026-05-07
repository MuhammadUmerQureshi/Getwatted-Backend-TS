/**
 * JSON Schema definitions for the drivers-groups module.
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
 * {@link ../drivers-groups.types.js | drivers-groups.types.ts}; drift
 * between the two causes silent 500s when the service returns data
 * that fails response validation.
 *
 * Every schema is tagged `Driver Groups` so Swagger UI groups them
 * together, and every schema declares `bearerAuth` so the spec
 * advertises that the endpoints require an authenticated request.
 *
 * @packageDocumentation
 */

import { responseEnvelope, requestEnvelope } from '../../schemas/common.schema.js';

/**
 * JSON Schema mirror of {@link DriverGroup}.
 */
const driverGroupSchema = {
    type: 'object',
    properties: {
        drivers_group_id: { type: 'integer' },
        drivers_group_company_id: { type: 'integer' },
        drivers_group_name: { type: 'string' },
        drivers_group_enabled: { type: 'boolean' },
        drivers_group_tariff_id: { type: 'integer', nullable: true },
        created_at: { type: 'string' },
        updated_at: { type: 'string' },
        company_name: { type: 'string' },
        tariffs_name: { type: 'string', nullable: true },
    },
};

/**
 * Schema for the `:id` URL parameter shared by single-resource routes.
 */
const driverGroupParamSchema = {
    type: 'object',
    required: ['id'],
    properties: { id: { type: 'integer' } },
};

/**
 * Bearer-token security requirement applied to every route in the module.
 */
const security = [{ bearerAuth: [] }];

/**
 * Fastify route schema for `GET /drivers-groups`.
 */
export const getDriverGroupsSchema = {
    tags: ['Driver Groups'],
    security,
    response: {
        200: responseEnvelope({ type: 'array', items: driverGroupSchema }),
    },
};

/**
 * Fastify route schema for `GET /drivers-groups/:id`.
 */
export const getDriverGroupSchema = {
    tags: ['Driver Groups'],
    security,
    params: driverGroupParamSchema,
    response: {
        200: responseEnvelope(driverGroupSchema),
    },
};

/**
 * Fastify route schema for `POST /drivers-groups`.
 *
 * @remarks
 * `drivers_group_name` is required. `drivers_group_company_id` is
 * super-admin-only — the service silently overrides any value
 * supplied by other roles with the caller's JWT `company_id`.
 * `drivers_group_tariff_id`, if supplied, must point at a tariff in
 * the same company.
 */
export const postDriverGroupSchema = {
    tags: ['Driver Groups'],
    security,
    body: requestEnvelope({
        type: 'object',
        required: ['drivers_group_name'],
        properties: {
            drivers_group_name: { type: 'string', minLength: 1 },
            drivers_group_company_id: { type: 'integer' },
            drivers_group_enabled: { type: 'boolean' },
            drivers_group_tariff_id: { type: 'integer' },
        },
    }),
    response: {
        201: responseEnvelope(driverGroupSchema),
    },
};

/**
 * Fastify route schema for `PUT /drivers-groups/:id`.
 *
 * @remarks
 * `drivers_group_tariff_id` is `nullable: true` so a client can pass
 * `null` to unpin the tariff. `drivers_group_company_id` is
 * super-admin-only and is stripped from non-super-admin requests by
 * the service.
 */
export const putDriverGroupSchema = {
    tags: ['Driver Groups'],
    security,
    params: driverGroupParamSchema,
    body: requestEnvelope({
        type: 'object',
        properties: {
            drivers_group_name: { type: 'string', minLength: 1 },
            drivers_group_company_id: { type: 'integer' },
            drivers_group_enabled: { type: 'boolean' },
            drivers_group_tariff_id: { type: 'integer', nullable: true },
        },
    }),
    response: {
        200: responseEnvelope(driverGroupSchema),
    },
};

/**
 * Fastify route schema for `DELETE /drivers-groups/:id`.
 *
 * @remarks
 * On success returns `200` with an empty `data` object. The service
 * rejects deletes for groups with assigned drivers by mapping the
 * Postgres foreign-key violation to a `409 Conflict`.
 */
export const deleteDriverGroupSchema = {
    tags: ['Driver Groups'],
    security,
    params: driverGroupParamSchema,
    response: {
        200: responseEnvelope({ type: 'object' }),
    },
};
