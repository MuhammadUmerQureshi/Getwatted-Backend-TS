/**
 * Fastify JSON Schemas for the billing-profiles module.
 *
 * @remarks
 * Every schema in this file feeds two systems at once:
 *
 * 1. Fastify's request/response validation pipeline (rejects malformed
 *    inputs before they reach the controller; coerces `params.id` to
 *    `number`).
 * 2. `@fastify/swagger`, which scrapes the schemas under the
 *    `Billing Profiles` tag to render the `/docs` OpenAPI page.
 *
 * Response shapes are wrapped with the project-wide
 * {@link ../../schemas/common.schema.js | responseEnvelope} helper so
 * the `{ message, request_id, data }` envelope stays byte-identical
 * across modules. **Do not** redefine the envelope inline — divergences
 * silently break OpenAPI doc consistency.
 *
 * The schemas declared here must stay in lock-step with the interfaces
 * in {@link ./billing-profiles.types.js | billing-profiles.types.ts};
 * a mismatch surfaces as a 500 from response validation rather than a
 * compile-time error.
 *
 * Every endpoint declares `security: [{ bearerAuth: [] }]` because the
 * routes mount inside the authenticated scope and demand a JWT.
 *
 * Note: this module exposes only read and delete endpoints.
 * Billing profiles are auto-created on first payment-method use via
 * {@link ./billing-profiles.service.js | getOrCreateBillingProfile},
 * so there is no `POST` or `PUT` schema here.
 *
 * @packageDocumentation
 */

import { responseEnvelope } from '../../schemas/common.schema.js';

/**
 * JSON Schema for the {@link BillingProfile} read shape.
 *
 * @remarks
 * The `user_*` columns are joined from the `users` table and are
 * nullable when the underlying user has been removed. `user_company_id`
 * is the field consumed by the service's `enforceScope` check.
 */
const billingProfileObject = {
    type: 'object',
    properties: {
        billing_profile_id: { type: 'integer' },
        billing_profile_user_id: { type: 'string' },
        billing_profile_stripe_cus_id: { type: 'string' },
        billing_profile_deleted_at: { type: 'string', nullable: true },
        created_at: { type: 'string' },
        updated_at: { type: 'string' },
        user_email: { type: 'string', nullable: true },
        user_first_name: { type: 'string', nullable: true },
        user_last_name: { type: 'string', nullable: true },
        user_company_id: { type: 'integer', nullable: true },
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
 * Schema for `GET /billing-profiles` — list every billing profile the
 * caller can see.
 *
 * @remarks
 * Service-layer scoping limits non-super-admin callers to profiles
 * whose joined `user_company_id` matches the caller's `company_id`.
 */
export const getBillingProfilesSchema = {
    tags: ['Billing Profiles'],
    security,
    response: {
        200: responseEnvelope({ type: 'array', items: billingProfileObject }),
    },
};

/**
 * Schema for `GET /billing-profiles/:id` — fetch one profile by id.
 */
export const getBillingProfileSchema = {
    tags: ['Billing Profiles'],
    security,
    params: idParam,
    response: {
        200: responseEnvelope(billingProfileObject),
    },
};

/**
 * Schema for `DELETE /billing-profiles/:id` — soft-delete the profile.
 *
 * @remarks
 * The service refuses to delete a profile that still has active payment
 * methods, surfacing a 409 with a domain-specific message. Deletion
 * sets `billing_profile_deleted_at`; the row is not physically removed.
 */
export const deleteBillingProfileSchema = {
    tags: ['Billing Profiles'],
    security,
    params: idParam,
    response: {
        200: responseEnvelope({ type: 'object' }),
    },
};