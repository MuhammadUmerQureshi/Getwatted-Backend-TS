/**
 * HTTP controllers for the connectors module.
 *
 * @remarks
 * Single-resource handlers receive `site_id`, `charger_id`, and
 * `connector_id` from the URL because the connectors table has a
 * 4-part composite key. The company portion is resolved by the
 * service.
 *
 * @packageDocumentation
 */

import type { FastifyRequest, FastifyReply } from 'fastify';
import { ConnectorsService } from './connectors.service.js';
import type { ApiRequest } from '../../types/api.types.js';
import type { CreateConnector, UpdateConnector } from './connectors.types.js';

/**
 * Handle `GET /connectors`.
 */
export async function listConnectors(request: FastifyRequest, reply: FastifyReply) {
    const request_id = crypto.randomUUID();
    const service = new ConnectorsService(request.server.db);
    const connectors = await service.getAll(request.user);
    return reply.send({ message: 'OK', request_id, data: connectors });
}

/**
 * Handle `GET /connectors/:site_id/:charger_id/:connector_id`.
 */
export async function getConnectorById(
    request: FastifyRequest<{ Params: { site_id: number; charger_id: number; connector_id: number } }>,
    reply: FastifyReply
) {
    const request_id = crypto.randomUUID();
    const service = new ConnectorsService(request.server.db);
    const connector = await service.getById(
        request.params.site_id,
        request.params.charger_id,
        request.params.connector_id,
        request.user
    );
    return reply.send({ message: 'OK', request_id, data: connector });
}

/**
 * Handle `POST /connectors`.
 */
export async function createConnector(
    request: FastifyRequest<{ Body: ApiRequest<CreateConnector> }>,
    reply: FastifyReply
) {
    const request_id = request.body.request_id ?? crypto.randomUUID();
    const service = new ConnectorsService(request.server.db);
    const connector = await service.create(request.body.request_body, request.user);
    return reply.status(201).send({ message: 'Created', request_id, data: connector });
}

/**
 * Handle `PUT /connectors/:site_id/:charger_id/:connector_id`.
 */
export async function updateConnector(
    request: FastifyRequest<{ Params: { site_id: number; charger_id: number; connector_id: number }; Body: ApiRequest<UpdateConnector> }>,
    reply: FastifyReply
) {
    const request_id = request.body.request_id ?? crypto.randomUUID();
    const service = new ConnectorsService(request.server.db);
    const connector = await service.update(
        request.params.site_id,
        request.params.charger_id,
        request.params.connector_id,
        request.body.request_body,
        request.user
    );
    return reply.send({ message: 'OK', request_id, data: connector });
}

/**
 * Handle `DELETE /connectors/:site_id/:charger_id/:connector_id`.
 */
export async function deleteConnector(
    request: FastifyRequest<{ Params: { site_id: number; charger_id: number; connector_id: number } }>,
    reply: FastifyReply
) {
    const request_id = crypto.randomUUID();
    const service = new ConnectorsService(request.server.db);
    await service.delete(request.params.site_id, request.params.charger_id, request.params.connector_id, request.user);
    return reply.send({ message: 'Deleted', request_id, data: {} });
}
