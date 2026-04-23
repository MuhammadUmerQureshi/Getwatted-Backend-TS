import type { FastifyInstance } from 'fastify';
import {
    listSiteGroupManagers,
    getSiteGroupManagerById,
    createSiteGroupManager,
    updateSiteGroupManager,
    deleteSiteGroupManager,
} from './site-group-managers.controller.js';
import {
    listSiteGroupManagersSchema,
    getSiteGroupManagerByIdSchema,
    createSiteGroupManagerSchema,
    updateSiteGroupManagerSchema,
    deleteSiteGroupManagerSchema,
} from './site-group-managers.schema.js';
import { requirePermission } from '../../plugins/auth.plugin.js';

export async function siteGroupManagersRoutes(fastify: FastifyInstance) {
    fastify.route({
        method: 'GET',
        url: '/',
        schema: listSiteGroupManagersSchema,
        preHandler: [requirePermission('site_group_manager:read')],
        handler: listSiteGroupManagers,
    });

    fastify.route({
        method: 'GET',
        url: '/:id',
        schema: getSiteGroupManagerByIdSchema,
        preHandler: [requirePermission('site_group_manager:read')],
        handler: getSiteGroupManagerById,
    });

    fastify.route({
        method: 'POST',
        url: '/',
        schema: createSiteGroupManagerSchema,
        preHandler: [requirePermission('site_group_manager:create')],
        handler: createSiteGroupManager,
    });

    fastify.route({
        method: 'PUT',
        url: '/:id',
        schema: updateSiteGroupManagerSchema,
        preHandler: [requirePermission('site_group_manager:update')],
        handler: updateSiteGroupManager,
    });

    fastify.route({
        method: 'DELETE',
        url: '/:id',
        schema: deleteSiteGroupManagerSchema,
        preHandler: [requirePermission('site_group_manager:delete')],
        handler: deleteSiteGroupManager,
    });
}