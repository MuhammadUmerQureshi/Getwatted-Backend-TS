/**
 * JSON Schema definitions for the drivers module.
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
 * {@link ../drivers.types.js | drivers.types.ts}; drift between the
 * two causes silent 500s when the service returns data that fails
 * response validation.
 *
 * No `POST` schema is defined: driver rows are inserted by the users
 * module's Keycloak saga, not directly via this module. The schemas
 * cover the GET / PUT / DELETE paths only.
 *
 * Every schema is tagged `Drivers` so Swagger UI groups them together,
 * and every schema declares `bearerAuth` so the spec advertises that
 * the endpoints require an authenticated request.
 *
 * @packageDocumentation
 */

import { responseEnvelope, requestEnvelope } from '../../schemas/common.schema.js';

/**
 * JSON Schema mirror of {@link Driver}.
 *
 * @remarks
 * Used as the `data` payload inside the standard API response envelope
 * produced by {@link responseEnvelope}. All joined `user_*` and
 * `company_name` / `drivers_group_name` fields are nullable because
 * the underlying joins are `LEFT JOIN`s or the source columns
 * themselves are nullable.
 */
const driverSchema = {
    type: 'object',
    properties: {
        driver_id: { type: 'integer' },
        driver_user_id: { type: 'string' },
        driver_group_id: { type: 'integer', nullable: true },
        driver_notif_actions: { type: 'boolean' },
        driver_notif_payments: { type: 'boolean' },
        driver_notif_system: { type: 'boolean' },
        created_at: { type: 'string' },
        updated_at: { type: 'string' },
        user_first_name: { type: 'string', nullable: true },
        user_last_name: { type: 'string', nullable: true },
        user_email: { type: 'string', nullable: true },
        user_phone: { type: 'string', nullable: true },
        user_company_id: { type: 'integer', nullable: true },
        company_name: { type: 'string', nullable: true },
        drivers_group_name: { type: 'string', nullable: true },
    },
};

/**
 * Schema for the `:id` URL parameter shared by single-resource routes.
 */
const driverParamSchema = {
    type: 'object',
    required: ['id'],
    properties: { id: { type: 'integer' } },
};

/**
 * Bearer-token security requirement applied to every route in the module.
 */
const security = [{ bearerAuth: [] }];

/**
 * Fastify route schema for `GET /drivers`.
 *
 * @remarks
 * Returns an array of {@link Driver}; the service filters by role:
 * super-admins see every driver, drivers see only their own row,
 * everyone else sees the drivers in their tenant.
 */
export const getDriversSchema = {
    tags: ['Drivers'],
    security,
    response: {
        200: responseEnvelope({ type: 'array', items: driverSchema }),
    },
};

/**
 * Fastify route schema for `GET /drivers/:id`.
 */
export const getDriverSchema = {
    tags: ['Drivers'],
    security,
    params: driverParamSchema,
    response: {
        200: responseEnvelope(driverSchema),
    },
};

/**
 * Fastify route schema for `PUT /drivers/:id`.
 *
 * @remarks
 * `driver_group_id` is `nullable: true` so a client can pass `null` to
 * unassign the driver from any group. Notification toggles are plain
 * booleans.
 */
export const putDriverSchema = {
    tags: ['Drivers'],
    security,
    params: driverParamSchema,
    body: requestEnvelope({
        type: 'object',
        properties: {
            driver_group_id: { type: 'integer', nullable: true },
            driver_notif_actions: { type: 'boolean' },
            driver_notif_payments: { type: 'boolean' },
            driver_notif_system: { type: 'boolean' },
        },
    }),
    response: {
        200: responseEnvelope(driverSchema),
    },
};

/**
 * Fastify route schema for `DELETE /drivers/:id`.
 *
 * @remarks
 * On success returns `200` with an empty `data` object. Charging
 * sessions reference `drivers` via foreign key, so a delete on a
 * driver who has session history will surface as a 409 from the
 * database — the service does not pre-check this.
 */
export const deleteDriverSchema = {
    tags: ['Drivers'],
    security,
    params: driverParamSchema,
    response: {
        200: responseEnvelope({ type: 'object' }),
    },
};
