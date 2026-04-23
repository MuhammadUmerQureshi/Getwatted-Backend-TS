import type { FastifyInstance } from 'fastify';
import {
    listChargingSessions,
    getChargingSessionById,
    createChargingSession,
    updateChargingSession,
    deleteChargingSession,
} from './charging-sessions.controller.js';
import {
    listChargingSessionsSchema,
    getChargingSessionByIdSchema,
    createChargingSessionSchema,
    updateChargingSessionSchema,
    deleteChargingSessionSchema,
} from './charging-sessions.schema.js';
import { requirePermission } from '../../plugins/auth.plugin.js';

export async function chargingSessionsRoutes(fastify: FastifyInstance) {
    fastify.route({
        method: 'GET',
        url: '/',
        schema: listChargingSessionsSchema,
        preHandler: [requirePermission('charging_session:read')],
        handler: listChargingSessions,
    });

    fastify.route({
        method: 'GET',
        url: '/:id',
        schema: getChargingSessionByIdSchema,
        preHandler: [requirePermission('charging_session:read')],
        handler: getChargingSessionById,
    });

    fastify.route({
        method: 'POST',
        url: '/',
        schema: createChargingSessionSchema,
        preHandler: [requirePermission('charging_session:create')],
        handler: createChargingSession,
    });

    fastify.route({
        method: 'PUT',
        url: '/:id',
        schema: updateChargingSessionSchema,
        preHandler: [requirePermission('charging_session:update')],
        handler: updateChargingSession,
    });

    fastify.route({
        method: 'DELETE',
        url: '/:id',
        schema: deleteChargingSessionSchema,
        preHandler: [requirePermission('charging_session:delete')],
        handler: deleteChargingSession,
    });
}