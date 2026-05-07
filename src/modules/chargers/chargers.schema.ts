/**
 * JSON Schema definitions for the chargers module.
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
 * {@link ../chargers.types.js | chargers.types.ts}; drift between the
 * two causes silent 500s when the service returns data that fails
 * response validation.
 *
 * Single-resource routes use a composite `:site_id/:charger_id` URL
 * because the chargers table has a composite primary key. The
 * `compositeParams` helper coerces both URL segments to integers
 * before the handler runs.
 *
 * Every schema is tagged `Chargers` so Swagger UI groups them
 * together, and every schema declares `bearerAuth` so the spec
 * advertises that the endpoints require an authenticated request.
 *
 * @packageDocumentation
 */

import { responseEnvelope, requestEnvelope } from '../../schemas/common.schema.js';

/**
 * JSON Schema mirror of {@link Charger}.
 *
 * @remarks
 * Day-of-week schedule fields and live-state fields are nullable
 * because the corresponding columns are nullable.
 */
const chargerSchema = {
    type: 'object',
    properties: {
        charger_id: { type: 'integer' },
        charger_company_id: { type: 'integer' },
        charger_site_id: { type: 'integer' },
        charger_name: { type: 'string' },
        charger_latitude: { type: 'number', nullable: true },
        charger_longitude: { type: 'number', nullable: true },
        charger_brand: { type: 'string', nullable: true },
        charger_model: { type: 'string', nullable: true },
        charger_type: { type: 'string', nullable: true },
        charger_serial: { type: 'string', nullable: true },
        charger_meter: { type: 'string', nullable: true },
        charger_meter_serial: { type: 'string', nullable: true },
        charger_pincode: { type: 'string', nullable: true },
        charger_ws_url: { type: 'string', nullable: true },
        charger_iccid: { type: 'string', nullable: true },
        charger_availability: { type: 'boolean' },
        charger_is_online: { type: 'boolean' },
        charger_enabled: { type: 'boolean' },
        charger_access_type: { type: 'string', nullable: true },
        charger_active_24x7: { type: 'boolean' },
        charger_mon_from: { type: 'string', nullable: true },
        charger_mon_to: { type: 'string', nullable: true },
        charger_tue_from: { type: 'string', nullable: true },
        charger_tue_to: { type: 'string', nullable: true },
        charger_wed_from: { type: 'string', nullable: true },
        charger_wed_to: { type: 'string', nullable: true },
        charger_thu_from: { type: 'string', nullable: true },
        charger_thu_to: { type: 'string', nullable: true },
        charger_fri_from: { type: 'string', nullable: true },
        charger_fri_to: { type: 'string', nullable: true },
        charger_sat_from: { type: 'string', nullable: true },
        charger_sat_to: { type: 'string', nullable: true },
        charger_sun_from: { type: 'string', nullable: true },
        charger_sun_to: { type: 'string', nullable: true },
        charger_last_conn: { type: 'string', nullable: true },
        charger_last_disconn: { type: 'string', nullable: true },
        charger_last_heartbeat: { type: 'string', nullable: true },
        charger_photo: { type: 'string', nullable: true },
        charger_firmware_version: { type: 'string', nullable: true },
        created_at: { type: 'string' },
        updated_at: { type: 'string' },
        company_name: { type: 'string' },
        site_name: { type: 'string' },
    },
};

/**
 * Composite URL params shared by single-resource routes.
 *
 * @remarks
 * Both `site_id` and `charger_id` are coerced to integers by Fastify
 * before the handler sees them, so handlers can rely on them being
 * `number`.
 */
const chargerCompositeParamSchema = {
    type: 'object',
    required: ['site_id', 'charger_id'],
    properties: {
        site_id: { type: 'integer' },
        charger_id: { type: 'integer' },
    },
};

/**
 * Bearer-token security requirement applied to every route in the module.
 */
const security = [{ bearerAuth: [] }];

/**
 * Fastify route schema for `GET /chargers`.
 */
export const getChargersSchema = {
    tags: ['Chargers'],
    security,
    response: {
        200: responseEnvelope({ type: 'array', items: chargerSchema }),
    },
};

/**
 * Fastify route schema for `GET /chargers/:site_id/:charger_id`.
 */
export const getChargerSchema = {
    tags: ['Chargers'],
    security,
    params: chargerCompositeParamSchema,
    response: {
        200: responseEnvelope(chargerSchema),
    },
};

/**
 * Fastify route schema for `POST /chargers`.
 *
 * @remarks
 * `charger_id`, `charger_site_id`, and `charger_name` are required;
 * `charger_company_id` is super-admin-only. The composite-key
 * uniqueness invariant on
 * `(charger_id, charger_company_id, charger_site_id)` is enforced by
 * the database.
 */
export const postChargerSchema = {
    tags: ['Chargers'],
    security,
    body: requestEnvelope({
        type: 'object',
        required: ['charger_id', 'charger_site_id', 'charger_name'],
        properties: {
            charger_id: { type: 'integer' },
            charger_site_id: { type: 'integer' },
            charger_company_id: { type: 'integer' },
            charger_name: { type: 'string' },
            charger_latitude: { type: 'number' },
            charger_longitude: { type: 'number' },
            charger_brand: { type: 'string' },
            charger_model: { type: 'string' },
            charger_type: { type: 'string' },
            charger_serial: { type: 'string' },
            charger_meter: { type: 'string' },
            charger_meter_serial: { type: 'string' },
            charger_pincode: { type: 'string' },
            charger_ws_url: { type: 'string' },
            charger_iccid: { type: 'string' },
            charger_availability: { type: 'boolean' },
            charger_enabled: { type: 'boolean' },
            charger_access_type: { type: 'string' },
            charger_active_24x7: { type: 'boolean' },
            charger_mon_from: { type: 'string' }, charger_mon_to: { type: 'string' },
            charger_tue_from: { type: 'string' }, charger_tue_to: { type: 'string' },
            charger_wed_from: { type: 'string' }, charger_wed_to: { type: 'string' },
            charger_thu_from: { type: 'string' }, charger_thu_to: { type: 'string' },
            charger_fri_from: { type: 'string' }, charger_fri_to: { type: 'string' },
            charger_sat_from: { type: 'string' }, charger_sat_to: { type: 'string' },
            charger_sun_from: { type: 'string' }, charger_sun_to: { type: 'string' },
            charger_photo: { type: 'string' },
            charger_firmware_version: { type: 'string' },
        },
    }),
    response: {
        201: responseEnvelope(chargerSchema),
    },
};

/**
 * Fastify route schema for `PUT /chargers/:site_id/:charger_id`.
 *
 * @remarks
 * Composite-key fields (`charger_id`, `charger_site_id`) are not
 * accepted in the body — the URL is authoritative. Live-state fields
 * (`charger_is_online`, `charger_last_*`) are also omitted because
 * they are written exclusively by the OCPP-J gateway.
 */
export const putChargerSchema = {
    tags: ['Chargers'],
    security,
    params: chargerCompositeParamSchema,
    body: requestEnvelope({
        type: 'object',
        properties: {
            charger_name: { type: 'string' },
            charger_company_id: { type: 'integer' },
            charger_latitude: { type: 'number' },
            charger_longitude: { type: 'number' },
            charger_brand: { type: 'string' },
            charger_model: { type: 'string' },
            charger_type: { type: 'string' },
            charger_serial: { type: 'string' },
            charger_meter: { type: 'string' },
            charger_meter_serial: { type: 'string' },
            charger_pincode: { type: 'string' },
            charger_ws_url: { type: 'string' },
            charger_iccid: { type: 'string' },
            charger_availability: { type: 'boolean' },
            charger_enabled: { type: 'boolean' },
            charger_access_type: { type: 'string' },
            charger_active_24x7: { type: 'boolean' },
            charger_mon_from: { type: 'string' }, charger_mon_to: { type: 'string' },
            charger_tue_from: { type: 'string' }, charger_tue_to: { type: 'string' },
            charger_wed_from: { type: 'string' }, charger_wed_to: { type: 'string' },
            charger_thu_from: { type: 'string' }, charger_thu_to: { type: 'string' },
            charger_fri_from: { type: 'string' }, charger_fri_to: { type: 'string' },
            charger_sat_from: { type: 'string' }, charger_sat_to: { type: 'string' },
            charger_sun_from: { type: 'string' }, charger_sun_to: { type: 'string' },
            charger_photo: { type: 'string' },
            charger_firmware_version: { type: 'string' },
        },
    }),
    response: {
        200: responseEnvelope(chargerSchema),
    },
};

/**
 * Fastify route schema for `DELETE /chargers/:site_id/:charger_id`.
 *
 * @remarks
 * The service rejects deletes for chargers with dependent rows (e.g.
 * connectors, charging sessions) by mapping the Postgres foreign-key
 * violation to a `409 Conflict`.
 */
export const deleteChargerSchema = {
    tags: ['Chargers'],
    security,
    params: chargerCompositeParamSchema,
    response: {
        200: responseEnvelope({ type: 'object' }),
    },
};
