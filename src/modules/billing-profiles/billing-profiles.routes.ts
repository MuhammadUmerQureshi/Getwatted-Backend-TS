/**
 * Route registration for the billing-profiles module.
 *
 * @remarks
 * Wired into the root application at the `/billing-profiles` prefix
 * from inside the authenticated route scope in
 * {@link ../../main.js | main.ts}. Because the parent scope already
 * attaches the `authenticate` `onRequest` hook, every route here can
 * assume `request.user` is populated with a valid `JwtPayload`.
 *
 * Billing profiles are tenant-scoped — each profile belongs to a user,
 * and that user belongs to a company. Read and delete endpoints are
 * gated by per-resource {@link requirePermission} grants, and the
 * service layer additionally calls `enforceScope` so a non-super-admin
 * cannot reach across tenants even with the right permission grant.
 *
 * Note: this module exposes no `POST` or `PUT`. Profiles are
 * auto-created on first payment-method use by
 * {@link ./billing-profiles.service.js | getOrCreateBillingProfile},
 * not by a client-driven create endpoint.
 *
 * @packageDocumentation
 */

import type { FastifyInstance } from 'fastify';
import {
    listBillingProfiles,
    getBillingProfileById,
    deleteBillingProfile,
} from './billing-profiles.controller.js';
import {
    getBillingProfilesSchema,
    getBillingProfileSchema,
    deleteBillingProfileSchema,
} from './billing-profiles.schema.js';
import { requirePermission } from '../../plugins/auth.plugin.js';

/**
 * Register the billing-profiles routes on a Fastify instance.
 *
 * @param fastify - The Fastify instance (or encapsulated scope) these
 * routes attach to. `main.ts` passes a scope prefixed with
 * `/billing-profiles`, so the URLs declared below are reachable as
 * `/billing-profiles/...`.
 *
 * @remarks
 * Endpoint summary:
 *
 * | Method   | Path     | Permission                | Handler                       | Schema                          |
 * | -------- | -------- | ------------------------- | ----------------------------- | ------------------------------- |
 * | `GET`    | `/`      | `billing_profile:read`    | {@link listBillingProfiles}   | {@link getBillingProfilesSchema}|
 * | `GET`    | `/:id`   | `billing_profile:read`    | {@link getBillingProfileById} | {@link getBillingProfileSchema} |
 * | `DELETE` | `/:id`   | `billing_profile:delete`  | {@link deleteBillingProfile}  | {@link deleteBillingProfileSchema}|
 */
export async function billingProfilesRoutes(fastify: FastifyInstance) {
    fastify.route({
        method: 'GET',
        url: '/',
        schema: getBillingProfilesSchema,
        preHandler: [requirePermission('billing_profile:read')],
        handler: listBillingProfiles,
    });

    fastify.route({
        method: 'GET',
        url: '/:id',
        schema: getBillingProfileSchema,
        preHandler: [requirePermission('billing_profile:read')],
        handler: getBillingProfileById,
    });

    fastify.route({
        method: 'DELETE',
        url: '/:id',
        schema: deleteBillingProfileSchema,
        preHandler: [requirePermission('billing_profile:delete')],
        handler: deleteBillingProfile,
    });
}
