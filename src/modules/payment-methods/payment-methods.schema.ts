/**
 * JSON Schema definitions for the payment-methods module.
 *
 * @remarks
 * These schemas power runtime validation (Fastify + Ajv) and OpenAPI
 * documentation (`@fastify/swagger`). Field shapes here must stay in
 * lock-step with the TypeScript types in
 * {@link ../payment-methods.types.js | payment-methods.types.ts};
 * drift causes silent 500s when the service returns data that fails
 * response validation.
 *
 * @packageDocumentation
 */

import { responseEnvelope, requestEnvelope } from '../../schemas/common.schema.js';

/**
 * JSON Schema mirror of {@link PaymentMethod}.
 *
 * @remarks
 * Card-shape fields (`brand`, `last4`, `exp_month`, `exp_year`,
 * `fingerprint`) are nullable because non-card Stripe payment methods
 * leave them empty. The joined `billing_profile_user_id` and
 * `user_company_id` are included to power tenant-scope filtering on the
 * read paths.
 */
const paymentMethodObject = {
    type: 'object',
    properties: {
        payment_method_id: { type: 'integer' },
        payment_method_profile_id: { type: 'integer' },
        payment_method_stripe_pm_id: { type: 'string' },
        payment_method_type: { type: 'string' },
        payment_method_brand: { type: 'string', nullable: true },
        payment_method_last4: { type: 'string', nullable: true },
        payment_method_exp_month: { type: 'integer', nullable: true },
        payment_method_exp_year: { type: 'integer', nullable: true },
        payment_method_fingerprint: { type: 'string', nullable: true },
        payment_method_is_default: { type: 'boolean' },
        payment_method_deleted_at: { type: 'string', nullable: true },
        created_at: { type: 'string' },
        updated_at: { type: 'string' },
        billing_profile_user_id: { type: 'string' },
        user_company_id: { type: 'integer', nullable: true },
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
 * Fastify route schema for `GET /payment-methods`.
 */
export const getPaymentMethodsSchema = {
    tags: ['Payment Methods'],
    security,
    response: { 200: responseEnvelope({ type: 'array', items: paymentMethodObject }) },
};

/**
 * Fastify route schema for `GET /payment-methods/:id`.
 */
export const getPaymentMethodSchema = {
    tags: ['Payment Methods'],
    security,
    params: idParam,
    response: { 200: responseEnvelope(paymentMethodObject) },
};

/**
 * Fastify route schema for `POST /payment-methods`.
 *
 * @remarks
 * `payment_method_profile_id` is optional in the schema because only
 * super_admin callers need to supply it; for everyone else the service
 * resolves the billing profile from the caller's JWT.
 */
export const postPaymentMethodSchema = {
    tags: ['Payment Methods'],
    security,
    body: requestEnvelope({
        type: 'object',
        required: ['payment_method_stripe_pm_id'],
        properties: {
            payment_method_profile_id: { type: 'integer' },
            payment_method_stripe_pm_id: { type: 'string', minLength: 1 },
            payment_method_is_default: { type: 'boolean' },
        },
    }),
    response: { 201: responseEnvelope(paymentMethodObject) },
};

/**
 * Fastify route schema for `PUT /payment-methods/:id`.
 *
 * @remarks
 * Only the default flag is mutable through this endpoint; Stripe-derived
 * metadata (brand, last4, expiry, fingerprint) is refreshed by the
 * `payment_method.updated` webhook handler.
 */
export const putPaymentMethodSchema = {
    tags: ['Payment Methods'],
    security,
    params: idParam,
    body: requestEnvelope({
        type: 'object',
        properties: {
            payment_method_is_default: { type: 'boolean' },
        },
    }),
    response: { 200: responseEnvelope(paymentMethodObject) },
};

/**
 * Fastify route schema for `DELETE /payment-methods/:id`.
 *
 * @remarks
 * The local row is soft-deleted (`payment_method_deleted_at` set) and
 * the Stripe detach is best-effort — see {@link PaymentMethodsService.delete}.
 */
export const deletePaymentMethodSchema = {
    tags: ['Payment Methods'],
    security,
    params: idParam,
    response: { 200: responseEnvelope({ type: 'object' }) },
};
