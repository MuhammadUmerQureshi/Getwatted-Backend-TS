/**
 * JSON Schema definitions for the charging-sessions module.
 *
 * @remarks
 * These schemas power runtime validation (Fastify + Ajv) and OpenAPI
 * documentation (`@fastify/swagger`). Field shapes here must stay in
 * lock-step with the TypeScript types in
 * {@link ../charging-sessions.types.js | charging-sessions.types.ts};
 * drift causes silent 500s when the service returns data that fails
 * response validation.
 *
 * @packageDocumentation
 */

import { responseEnvelope, requestEnvelope } from '../../schemas/common.schema.js';

/**
 * JSON Schema mirror of {@link ChargingSession}.
 *
 * @remarks
 * Lifecycle and billing fields are nullable because a session can
 * be in many intermediate states.
 */
const chargingSessionSchema = {
    type: 'object',
    properties: {
        charging_session_id: { type: 'integer' },
        charging_session_company_id: { type: 'integer' },
        charging_session_site_id: { type: 'integer' },
        charging_session_charger_id: { type: 'integer' },
        charging_session_connector_id: { type: 'integer' },
        charging_session_driver_id: { type: 'integer', nullable: true },
        charging_session_rfid_card: { type: 'string', nullable: true },
        charging_session_start_time: { type: 'string', nullable: true },
        charging_session_end_time: { type: 'string', nullable: true },
        charging_session_duration: { type: 'string', nullable: true },
        charging_session_stop_reason: { type: 'string', nullable: true },
        charging_session_status: { type: 'string', nullable: true },
        charging_session_energy_kwh: { type: 'number', nullable: true },
        charging_session_tariff_id: { type: 'integer', nullable: true },
        charging_session_cost: { type: 'number', nullable: true },
        charging_session_discount_id: { type: 'integer', nullable: true },
        charging_session_payment_amount: { type: 'number', nullable: true },
        charging_session_payment_status: { type: 'string', nullable: true },
        created_at: { type: 'string' },
        updated_at: { type: 'string' },
        company_name: { type: 'string' },
        site_name: { type: 'string' },
        charger_name: { type: 'string' },
        connector_type: { type: 'string', nullable: true },
        driver_user_id: { type: 'string', nullable: true },
        tariffs_name: { type: 'string', nullable: true },
    },
};

/**
 * Schema for the `:id` URL parameter shared by single-resource routes.
 */
const chargingSessionParamSchema = {
    type: 'object',
    required: ['id'],
    properties: { id: { type: 'integer' } },
};

/**
 * Bearer-token security requirement applied to every route in the module.
 */
const security = [{ bearerAuth: [] }];

/**
 * Fastify route schema for `GET /charging-sessions`.
 */
export const getChargingSessionsSchema = {
    tags: ['Charging Sessions'],
    security,
    response: {
        200: responseEnvelope({ type: 'array', items: chargingSessionSchema }),
    },
};

/**
 * Fastify route schema for `GET /charging-sessions/:id`.
 */
export const getChargingSessionSchema = {
    tags: ['Charging Sessions'],
    security,
    params: chargingSessionParamSchema,
    response: {
        200: responseEnvelope(chargingSessionSchema),
    },
};

/**
 * Fastify route schema for `POST /charging-sessions`.
 */
export const postChargingSessionSchema = {
    tags: ['Charging Sessions'],
    security,
    body: requestEnvelope({
        type: 'object',
        required: ['charging_session_site_id', 'charging_session_charger_id', 'charging_session_connector_id'],
        properties: {
            charging_session_company_id: { type: 'integer' },
            charging_session_site_id: { type: 'integer' },
            charging_session_charger_id: { type: 'integer' },
            charging_session_connector_id: { type: 'integer' },
            charging_session_driver_id: { type: 'integer' },
            charging_session_rfid_card: { type: 'string' },
            charging_session_start_time: { type: 'string' },
            charging_session_end_time: { type: 'string' },
            charging_session_duration: { type: 'string' },
            charging_session_stop_reason: { type: 'string' },
            charging_session_status: { type: 'string' },
            charging_session_energy_kwh: { type: 'number' },
            charging_session_tariff_id: { type: 'integer' },
            charging_session_cost: { type: 'number' },
            charging_session_discount_id: { type: 'integer' },
            charging_session_payment_amount: { type: 'number' },
            charging_session_payment_status: { type: 'string' },
        },
    }),
    response: {
        201: responseEnvelope(chargingSessionSchema),
    },
};

/**
 * Fastify route schema for `PUT /charging-sessions/:id`.
 *
 * @remarks
 * Billing-output fields are accepted by the schema but stripped by
 * the service for non-super-admin callers, so a tenant admin
 * supplying them silently has no effect — the operation succeeds
 * but the billing fields are unchanged.
 */
export const putChargingSessionSchema = {
    tags: ['Charging Sessions'],
    security,
    params: chargingSessionParamSchema,
    body: requestEnvelope({
        type: 'object',
        properties: {
            charging_session_driver_id: { type: 'integer', nullable: true },
            charging_session_rfid_card: { type: 'string' },
            charging_session_start_time: { type: 'string' },
            charging_session_end_time: { type: 'string' },
            charging_session_duration: { type: 'string' },
            charging_session_stop_reason: { type: 'string' },
            charging_session_status: { type: 'string' },
            charging_session_energy_kwh: { type: 'number' },
            charging_session_tariff_id: { type: 'integer', nullable: true },
            charging_session_cost: { type: 'number' },
            charging_session_discount_id: { type: 'integer', nullable: true },
            charging_session_payment_amount: { type: 'number' },
            charging_session_payment_status: { type: 'string' },
        },
    }),
    response: {
        200: responseEnvelope(chargingSessionSchema),
    },
};

/**
 * Fastify route schema for `DELETE /charging-sessions/:id`.
 */
export const deleteChargingSessionSchema = {
    tags: ['Charging Sessions'],
    security,
    params: chargingSessionParamSchema,
    response: {
        200: responseEnvelope({ type: 'object' }),
    },
};
