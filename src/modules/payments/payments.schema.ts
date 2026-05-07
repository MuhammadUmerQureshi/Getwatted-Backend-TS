/**
 * JSON Schema definitions for the payments module.
 *
 * @remarks
 * These schemas power runtime validation (Fastify + Ajv) and OpenAPI
 * documentation (`@fastify/swagger`). Field shapes here must stay in
 * lock-step with the TypeScript types in
 * {@link ../payments.types.js | payments.types.ts}; drift causes silent
 * 500s when the service returns data that fails response validation.
 *
 * @packageDocumentation
 */

import { responseEnvelope, requestEnvelope } from '../../schemas/common.schema.js';

/**
 * JSON Schema mirror of {@link Payment}.
 *
 * @remarks
 * `payment_amount_minor` is a string because Postgres `BIGINT` arrives
 * as a string from `node-postgres`. The joined display fields
 * (`company_name`, `site_name`, `driver_user_id`) come from the
 * repository's JOIN.
 */
const paymentObject = {
    type: 'object',
    properties: {
        payment_id: { type: 'integer' },
        payment_driver_id: { type: 'integer', nullable: true },
        payment_company_id: { type: 'integer' },
        payment_site_id: { type: 'integer' },
        payment_charger_id: { type: 'integer' },
        payment_session_id: { type: 'integer', nullable: true },
        payment_profile_id: { type: 'integer' },
        payment_method_id: { type: 'integer', nullable: true },
        payment_amount_minor: { type: 'string' },
        payment_currency: { type: 'string' },
        payment_status: { type: 'string' },
        payment_stripe_intent_id: { type: 'string', nullable: true },
        payment_stripe_charge_id: { type: 'string', nullable: true },
        payment_idempotency_key: { type: 'string' },
        payment_failure_code: { type: 'string', nullable: true },
        payment_failure_message: { type: 'string', nullable: true },
        payment_next_action_type: { type: 'string', nullable: true },
        payment_receipt_url: { type: 'string', nullable: true },
        payment_charged_at: { type: 'string', nullable: true },
        created_at: { type: 'string' },
        updated_at: { type: 'string' },
        company_name: { type: 'string' },
        site_name: { type: 'string' },
        driver_user_id: { type: 'string', nullable: true },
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

const paymentStatusEnum = [
    'requires_payment_method', 'requires_confirmation', 'requires_action',
    'processing', 'requires_capture', 'canceled', 'succeeded', 'failed',
];

/**
 * Bearer-token security requirement applied to every route in the module.
 */
const security = [{ bearerAuth: [] }];

/**
 * Fastify route schema for `GET /payments`.
 */
export const getPaymentsSchema = {
    tags: ['Payments'],
    security,
    response: { 200: responseEnvelope({ type: 'array', items: paymentObject }) },
};

/**
 * Fastify route schema for `GET /payments/:id`.
 */
export const getPaymentSchema = {
    tags: ['Payments'],
    security,
    params: idParam,
    response: { 200: responseEnvelope(paymentObject) },
};

/**
 * Fastify route schema for `POST /payments`.
 *
 * @remarks
 * `payment_amount` is supplied in major units; the service converts to
 * minor units (cents) before sending to Stripe.
 */
export const postPaymentSchema = {
    tags: ['Payments'],
    security,
    body: requestEnvelope({
        type: 'object',
        required: ['payment_driver_id', 'payment_site_id', 'payment_charger_id', 'payment_method_id', 'payment_amount'],
        properties: {
            payment_driver_id: { type: 'integer' },
            payment_company_id: { type: 'integer' },
            payment_site_id: { type: 'integer' },
            payment_charger_id: { type: 'integer' },
            payment_session_id: { type: 'integer' },
            payment_method_id: { type: 'integer' },
            payment_amount: { type: 'number', exclusiveMinimum: 0 },
            payment_currency: { type: 'string', minLength: 3, maxLength: 3 },
        },
    }),
    response: { 201: responseEnvelope(paymentObject) },
};

/**
 * Fastify route schema for `PUT /payments/:id`.
 *
 * @remarks
 * Most of these fields are normally written by the Stripe webhook
 * handler; this endpoint exists for manual support corrections.
 */
export const putPaymentSchema = {
    tags: ['Payments'],
    security,
    params: idParam,
    body: requestEnvelope({
        type: 'object',
        properties: {
            payment_status: { type: 'string', enum: paymentStatusEnum },
            payment_stripe_intent_id: { type: 'string' },
            payment_stripe_charge_id: { type: 'string' },
            payment_failure_code: { type: 'string' },
            payment_failure_message: { type: 'string' },
            payment_next_action_type: { type: 'string' },
            payment_receipt_url: { type: 'string' },
            payment_charged_at: { type: 'string' },
        },
    }),
    response: { 200: responseEnvelope(paymentObject) },
};

/**
 * Fastify route schema for `DELETE /payments/:id`.
 */
export const deletePaymentSchema = {
    tags: ['Payments'],
    security,
    params: idParam,
    response: { 200: responseEnvelope({ type: 'object' }) },
};
