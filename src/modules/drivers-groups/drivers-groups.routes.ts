import type { FastifyInstance } from 'fastify';
import {
    listDriverGroups,
    getDriverGroupById,
    createDriverGroup,
    updateDriverGroup,
    deleteDriverGroup,
} from './drivers-groups.controller.js';
import {
    listDriverGroupsSchema,
    getDriverGroupByIdSchema,
    createDriverGroupSchema,
    updateDriverGroupSchema,
    deleteDriverGroupSchema,
} from './drivers-groups.schema.js';
import { requirePermission } from '../../plugins/auth.plugin.js';

export async function driverGroupsRoutes(fastify: FastifyInstance) {
    fastify.route({
        method: 'GET',
        url: '/',
        schema: listDriverGroupsSchema,
        preHandler: [requirePermission('driver_group:read')],
        handler: listDriverGroups,
    });

    fastify.route({
        method: 'GET',
        url: '/:id',
        schema: getDriverGroupByIdSchema,
        preHandler: [requirePermission('driver_group:read')],
        handler: getDriverGroupById,
    });

    fastify.route({
        method: 'POST',
        url: '/',
        schema: createDriverGroupSchema,
        preHandler: [requirePermission('driver_group:create')],
        handler: createDriverGroup,
    });

    fastify.route({
        method: 'PUT',
        url: '/:id',
        schema: updateDriverGroupSchema,
        preHandler: [requirePermission('driver_group:update')],
        handler: updateDriverGroup,
    });

    fastify.route({
        method: 'DELETE',
        url: '/:id',
        schema: deleteDriverGroupSchema,
        preHandler: [requirePermission('driver_group:delete')],
        handler: deleteDriverGroup,
    });
}