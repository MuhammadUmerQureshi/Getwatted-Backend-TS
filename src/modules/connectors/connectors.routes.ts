import type { FastifyInstance } from 'fastify';
import {
    listConnectors,
    getConnectorById,
    createConnector,
    updateConnector,
    deleteConnector,
} from './connectors.controller.js';
import {
    listConnectorsSchema,
    getConnectorByIdSchema,
    createConnectorSchema,
    updateConnectorSchema,
    deleteConnectorSchema,
} from './connectors.schema.js';
import { requirePermission } from '../../plugins/auth.plugin.js';

export async function connectorsRoutes(fastify: FastifyInstance) {
    fastify.route({
        method: 'GET',
        url: '/',
        schema: listConnectorsSchema,
        preHandler: [requirePermission('connector:read')],
        handler: listConnectors,
    });

    fastify.route({
        method: 'GET',
        url: '/:site_id/:charger_id/:connector_id',
        schema: getConnectorByIdSchema,
        preHandler: [requirePermission('connector:read')],
        handler: getConnectorById,
    });

    fastify.route({
        method: 'POST',
        url: '/',
        schema: createConnectorSchema,
        preHandler: [requirePermission('connector:create')],
        handler: createConnector,
    });

    fastify.route({
        method: 'PUT',
        url: '/:site_id/:charger_id/:connector_id',
        schema: updateConnectorSchema,
        preHandler: [requirePermission('connector:update')],
        handler: updateConnector,
    });

    fastify.route({
        method: 'DELETE',
        url: '/:site_id/:charger_id/:connector_id',
        schema: deleteConnectorSchema,
        preHandler: [requirePermission('connector:delete')],
        handler: deleteConnector,
    });
}