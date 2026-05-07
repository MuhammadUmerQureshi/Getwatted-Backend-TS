/**
 * Route registration for the charging-sessions module.
 *
 * @remarks
 * Wired into the root application at the `/charging-sessions` prefix
 * from inside the authenticated route scope in
 * {@link ../../main.js | main.ts}.
 *
 * @packageDocumentation
 */

import type { FastifyInstance } from 'fastify';
import {
    listChargingSessions,
    getChargingSessionById,
    createChargingSession,
    updateChargingSession,
    deleteChargingSession,
} from './charging-sessions.controller.js';
import {
    getChargingSessionsSchema,
    getChargingSessionSchema,
    postChargingSessionSchema,
    putChargingSessionSchema,
    deleteChargingSessionSchema,
} from './charging-sessions.schema.js';
import { requirePermission } from '../../plugins/auth.plugin.js';

/**
 * Register the charging-sessions routes on a Fastify instance.
 */
export async function chargingSessionsRoutes(fastify: FastifyInstance) {
    fastify.route({
        method: 'GET',
        url: '/',
        schema: getChargingSessionsSchema,
        preHandler: [requirePermission('charging_session:read')],
        handler: listChargingSessions,
    });

    fastify.route({
        method: 'GET',
        url: '/:id',
        schema: getChargingSessionSchema,
        preHandler: [requirePermission('charging_session:read')],
        handler: getChargingSessionById,
    });

    fastify.route({
        method: 'POST',
        url: '/',
        schema: postChargingSessionSchema,
        preHandler: [requirePermission('charging_session:create')],
        handler: createChargingSession,
    });

    fastify.route({
        method: 'PUT',
        url: '/:id',
        schema: putChargingSessionSchema,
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
