/**
 * JSON Schema definitions for the tariffs module.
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
 * {@link ../tariffs.types.js | tariffs.types.ts}; drift between the
 * two causes silent 500s when the service returns data that fails
 * response validation.
 *
 * Every schema is tagged `Tariffs` so Swagger UI groups them together,
 * and every schema declares `bearerAuth` so the spec advertises that the
 * endpoints require an authenticated request.
 *
 * @packageDocumentation
 */

import { requestEnvelope, responseEnvelope } from '../../schemas/common.schema.js';

/**
 * JSON Schema mirror of {@link Tariff}.
 *
 * @remarks
 * Includes the joined display field `company_name` the repository emits
 * alongside the raw foreign key. Numeric rate/fee columns surface as
 * strings because Postgres `NUMERIC` is returned as text by `node-postgres`.
 */
const tariffObject = {
    type: 'object',
    properties: {
        tariffs_id: { type: 'integer' },
        tariffs_company_id: { type: 'integer' },
        tariffs_enabled: { type: 'boolean' },
        tariffs_name: { type: 'string' },
        tariffs_type: { type: 'string', nullable: true },
        tariffs_per: { type: 'string', nullable: true },
        tariffs_rate_daytime: { type: 'string', nullable: true },
        tariffs_rate_nighttime: { type: 'string', nullable: true },
        tariffs_daytime_from: { type: 'string', nullable: true },
        tariffs_daytime_to: { type: 'string', nullable: true },
        tariffs_nighttime_from: { type: 'string', nullable: true },
        tariffs_nighttime_to: { type: 'string', nullable: true },
        tariffs_fixed_start_fee: { type: 'string', nullable: true },
        tariffs_idle_charging_fee: { type: 'string', nullable: true },
        tariffs_idle_apply_after_sec: { type: 'integer', nullable: true },
        created_at: { type: 'string' },
        updated_at: { type: 'string' },
        company_name: { type: 'string' },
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

const tariffTypeEnum = ['time_based', 'energy_based', 'flat', 'hybrid'];
const tariffPerEnum = ['kwh', 'minute', 'hour', 'session'];

/**
 * Bearer-token security requirement applied to every route in the module.
 */
const security = [{ bearerAuth: [] }];

/**
 * Fastify route schema for `GET /tariffs`.
 *
 * @remarks
 * No body, no params. Returns an array of {@link Tariff}; the service
 * filters down to the caller's tenant unless they are `super_admin`.
 */
export const getTariffsSchema = {
    tags: ['Tariffs'],
    security,
    response: {
        200: responseEnvelope({ type: 'array', items: tariffObject }),
    },
};

/**
 * Fastify route schema for `GET /tariffs/:id`.
 */
export const getTariffSchema = {
    tags: ['Tariffs'],
    security,
    params: idParam,
    response: {
        200: responseEnvelope(tariffObject),
    },
};

/**
 * Fastify route schema for `POST /tariffs`.
 *
 * @remarks
 * `tariffs_company_id` is required for `super_admin` callers (who must
 * pick the owning tenant explicitly) and ignored for everyone else (the
 * service substitutes the caller's `company_id` claim). The schema does
 * not enforce that distinction — the service does — so the field is
 * declared as a plain optional integer here.
 */
export const postTariffSchema = {
    tags: ['Tariffs'],
    security,
    body: requestEnvelope({
        type: 'object',
        required: ['tariffs_name'],
        properties: {
            tariffs_name: { type: 'string', minLength: 1 },
            tariffs_company_id: { type: 'integer' },
            tariffs_enabled: { type: 'boolean' },
            tariffs_type: { type: 'string', enum: tariffTypeEnum },
            tariffs_per: { type: 'string', enum: tariffPerEnum },
            tariffs_rate_daytime: { type: 'number' },
            tariffs_rate_nighttime: { type: 'number' },
            tariffs_daytime_from: { type: 'string' },
            tariffs_daytime_to: { type: 'string' },
            tariffs_nighttime_from: { type: 'string' },
            tariffs_nighttime_to: { type: 'string' },
            tariffs_fixed_start_fee: { type: 'number' },
            tariffs_idle_charging_fee: { type: 'number' },
            tariffs_idle_apply_after_sec: { type: 'integer' },
        },
    }),
    response: {
        201: responseEnvelope(tariffObject),
    },
};

/**
 * Fastify route schema for `PUT /tariffs/:id`.
 *
 * @remarks
 * Every field is optional — a partial update only writes the columns
 * present in the body. `tariffs_company_id` is accepted by the schema
 * but the service strips it for non-`super_admin` callers, since
 * reassigning a tariff to another tenant is a privileged operation.
 */
export const putTariffSchema = {
    tags: ['Tariffs'],
    security,
    params: idParam,
    body: requestEnvelope({
        type: 'object',
        properties: {
            tariffs_name: { type: 'string', minLength: 1 },
            tariffs_company_id: { type: 'integer' },
            tariffs_enabled: { type: 'boolean' },
            tariffs_type: { type: 'string', enum: tariffTypeEnum },
            tariffs_per: { type: 'string', enum: tariffPerEnum },
            tariffs_rate_daytime: { type: 'number' },
            tariffs_rate_nighttime: { type: 'number' },
            tariffs_daytime_from: { type: 'string' },
            tariffs_daytime_to: { type: 'string' },
            tariffs_nighttime_from: { type: 'string' },
            tariffs_nighttime_to: { type: 'string' },
            tariffs_fixed_start_fee: { type: 'number' },
            tariffs_idle_charging_fee: { type: 'number' },
            tariffs_idle_apply_after_sec: { type: 'integer' },
        },
    }),
    response: {
        200: responseEnvelope(tariffObject),
    },
};

/**
 * Fastify route schema for `DELETE /tariffs/:id`.
 *
 * @remarks
 * On success returns `200` with an empty `data` object. The service
 * rejects deletion when the tariff is referenced by an existing drivers
 * group (Postgres foreign-key violation `23503` → `409 Conflict`).
 */
export const deleteTariffSchema = {
    tags: ['Tariffs'],
    security,
    params: idParam,
    response: {
        200: responseEnvelope({ type: 'object' }),
    },
};