import type { FastifyInstance } from 'fastify';
import { listBillingProfiles, getBillingProfileById, deleteBillingProfile } from './billing-profiles.controller.js';
import { listBillingProfilesSchema, getBillingProfileByIdSchema, deleteBillingProfileSchema } from './billing-profiles.schema.js';
import { requirePermission } from '../../plugins/auth.plugin.js';

export async function billingProfilesRoutes(fastify: FastifyInstance) {
    fastify.route({
        method: 'GET',
        url: '/',
        schema: listBillingProfilesSchema,
        preHandler: [requirePermission('billing_profile:read')],
        handler: listBillingProfiles,
    });

    fastify.route({
        method: 'GET',
        url: '/:id',
        schema: getBillingProfileByIdSchema,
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
