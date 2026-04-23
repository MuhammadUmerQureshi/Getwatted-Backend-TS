import type { FastifyInstance } from 'fastify';
import {
    listDrivers,
    getDriverById,
    updateDriver,
    deleteDriver,
} from './drivers.controller.js';
import {
    listDriversSchema,
    getDriverByIdSchema,
    updateDriverSchema,
    deleteDriverSchema,
} from './drivers.schema.js';
import { requirePermission } from '../../plugins/auth.plugin.js';

export async function driversRoutes(fastify: FastifyInstance) {
    fastify.route({
        method: 'GET',
        url: '/',
        schema: listDriversSchema,
        preHandler: [requirePermission('driver:read')],
        handler: listDrivers,
    });

    fastify.route({
        method: 'GET',
        url: '/:id',
        schema: getDriverByIdSchema,
        preHandler: [requirePermission('driver:read')],
        handler: getDriverById,
    });

    fastify.route({
        method: 'PUT',
        url: '/:id',
        schema: updateDriverSchema,
        preHandler: [requirePermission('driver:update')],
        handler: updateDriver,
    });

    fastify.route({
        method: 'DELETE',
        url: '/:id',
        schema: deleteDriverSchema,
        preHandler: [requirePermission('driver:delete')],
        handler: deleteDriver,
    });
}