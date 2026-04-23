import type { FastifyInstance } from 'fastify';
import {
    listSiteGroups,
    getSiteGroupById,
    createSiteGroup,
    updateSiteGroup,
    deleteSiteGroup,
} from './site-groups.controller.js';
import {
    listSiteGroupsSchema,
    getSiteGroupByIdSchema,
    createSiteGroupSchema,
    updateSiteGroupSchema,
    deleteSiteGroupSchema,
} from './site-groups.schema.js';
import { requirePermission } from '../../plugins/auth.plugin.js';

export async function siteGroupsRoutes(fastify: FastifyInstance) {
    fastify.route({
        method: 'GET',
        url: '/',
        schema: listSiteGroupsSchema,
        preHandler: [requirePermission('site_group:read')],
        handler: listSiteGroups,
    });

    fastify.route({
        method: 'GET',
        url: '/:id',
        schema: getSiteGroupByIdSchema,
        preHandler: [requirePermission('site_group:read')],
        handler: getSiteGroupById,
    });

    fastify.route({
        method: 'POST',
        url: '/',
        schema: createSiteGroupSchema,
        preHandler: [requirePermission('site_group:create')],
        handler: createSiteGroup,
    });

    fastify.route({
        method: 'PUT',
        url: '/:id',
        schema: updateSiteGroupSchema,
        preHandler: [requirePermission('site_group:update')],
        handler: updateSiteGroup,
    });

    fastify.route({
        method: 'DELETE',
        url: '/:id',
        schema: deleteSiteGroupSchema,
        preHandler: [requirePermission('site_group:delete')],
        handler: deleteSiteGroup,
    });
}