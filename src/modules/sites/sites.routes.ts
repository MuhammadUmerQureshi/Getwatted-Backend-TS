import type { FastifyInstance } from 'fastify';
import {
    listSites,
    getSiteById,
    createSite,
    updateSite,
    deleteSite,
} from './sites.controller.js';
import {
    listSitesSchema,
    getSiteByIdSchema,
    createSiteSchema,
    updateSiteSchema,
    deleteSiteSchema,
} from './sites.schema.js';
import { requirePermission } from '../../plugins/auth.plugin.js';

export async function sitesRoutes(fastify: FastifyInstance) {
    fastify.route({
        method: 'GET',
        url: '/',
        schema: listSitesSchema,
        preHandler: [requirePermission('site:read')],
        handler: listSites,
    });

    fastify.route({
        method: 'GET',
        url: '/:id',
        schema: getSiteByIdSchema,
        preHandler: [requirePermission('site:read')],
        handler: getSiteById,
    });

    fastify.route({
        method: 'POST',
        url: '/',
        schema: createSiteSchema,
        preHandler: [requirePermission('site:create')],
        handler: createSite,
    });

    fastify.route({
        method: 'PUT',
        url: '/:id',
        schema: updateSiteSchema,
        preHandler: [requirePermission('site:update')],
        handler: updateSite,
    });

    fastify.route({
        method: 'DELETE',
        url: '/:id',
        schema: deleteSiteSchema,
        preHandler: [requirePermission('site:delete')],
        handler: deleteSite,
    });
}