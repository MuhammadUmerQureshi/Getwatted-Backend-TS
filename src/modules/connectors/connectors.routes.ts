/**
 * Route registration for the connectors module.
 *
 * @remarks
 * Wired into the root application at the `/connectors` prefix from
 * inside the authenticated route scope in
 * {@link ../../main.js | main.ts}. Single-resource routes use a 3-part
 * composite `:site_id/:charger_id/:connector_id` URL.
 *
 * @packageDocumentation
 */

import type { FastifyInstance } from 'fastify';
import {
    listConnectors,
    getConnectorById,
    createConnector,
    updateConnector,
    deleteConnector,
} from './connectors.controller.js';
import {
    getConnectorsSchema,
    getConnectorSchema,
    postConnectorSchema,
    putConnectorSchema,
    deleteConnectorSchema,
} from './connectors.schema.js';
import { requirePermission } from '../../plugins/auth.plugin.js';

/**
 * Register the connectors routes on a Fastify instance.
 */
export async function connectorsRoutes(fastify: FastifyInstance) {
    fastify.route({
        method: 'GET',
        url: '/',
        schema: getConnectorsSchema,
        preHandler: [requirePermission('connector:read')],
        handler: listConnectors,
    });

    fastify.route({
        method: 'GET',
        url: '/:site_id/:charger_id/:connector_id',
        schema: getConnectorSchema,
        preHandler: [requirePermission('connector:read')],
        handler: getConnectorById,
    });

    fastify.route({
        method: 'POST',
        url: '/',
        schema: postConnectorSchema,
        preHandler: [requirePermission('connector:create')],
        handler: createConnector,
    });

    fastify.route({
        method: 'PUT',
        url: '/:site_id/:charger_id/:connector_id',
        schema: putConnectorSchema,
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
