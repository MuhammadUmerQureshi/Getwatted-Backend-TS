import type { FastifyInstance } from 'fastify';
import {
    listChargers,
    getChargerById,
    createCharger,
    updateCharger,
    deleteCharger,
} from './chargers.controller.js';
import {
    listChargersSchema,
    getChargerByIdSchema,
    createChargerSchema,
    updateChargerSchema,
    deleteChargerSchema,
} from './chargers.schema.js';
import { requirePermission } from '../../plugins/auth.plugin.js';

export async function chargersRoutes(fastify: FastifyInstance) {
    fastify.route({
        method: 'GET',
        url: '/',
        schema: listChargersSchema,
        preHandler: [requirePermission('charger:read')],
        handler: listChargers,
    });

    fastify.route({
        method: 'GET',
        url: '/:site_id/:charger_id',
        schema: getChargerByIdSchema,
        preHandler: [requirePermission('charger:read')],
        handler: getChargerById,
    });

    fastify.route({
        method: 'POST',
        url: '/',
        schema: createChargerSchema,
        preHandler: [requirePermission('charger:create')],
        handler: createCharger,
    });

    fastify.route({
        method: 'PUT',
        url: '/:site_id/:charger_id',
        schema: updateChargerSchema,
        preHandler: [requirePermission('charger:update')],
        handler: updateCharger,
    });

    fastify.route({
        method: 'DELETE',
        url: '/:site_id/:charger_id',
        schema: deleteChargerSchema,
        preHandler: [requirePermission('charger:delete')],
        handler: deleteCharger,
    });
}