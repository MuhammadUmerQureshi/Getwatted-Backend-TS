/**
 * HTTP controllers for the chargers module.
 *
 * @remarks
 * Single-resource handlers receive both `site_id` and `charger_id`
 * from the URL because the chargers table has a composite primary
 * key. The company portion of the key is resolved by the service
 * layer from the caller's JWT, so handlers do not deal with it
 * directly.
 *
 * Each handler instantiates a fresh {@link ChargersService} per
 * request using `request.server.db`, and generates (or carries
 * through) a unique `request_id` for cross-log correlation.
 *
 * @packageDocumentation
 */

import type { FastifyRequest, FastifyReply } from 'fastify';
import { ChargersService } from './chargers.service.js';
import type { ApiRequest } from '../../types/api.types.js';
import type { CreateCharger, UpdateCharger } from './chargers.types.js';

/**
 * Handle `GET /chargers`.
 */
export async function listChargers(request: FastifyRequest, reply: FastifyReply) {
    const request_id = crypto.randomUUID();
    const service = new ChargersService(request.server.db);
    const chargers = await service.getAll(request.user);
    return reply.send({ message: 'OK', request_id, data: chargers });
}

/**
 * Handle `GET /chargers/:site_id/:charger_id`.
 */
export async function getChargerById(
    request: FastifyRequest<{ Params: { site_id: number; charger_id: number } }>,
    reply: FastifyReply
) {
    const request_id = crypto.randomUUID();
    const service = new ChargersService(request.server.db);
    const charger = await service.getById(request.params.site_id, request.params.charger_id, request.user);
    return reply.send({ message: 'OK', request_id, data: charger });
}

/**
 * Handle `POST /chargers`.
 */
export async function createCharger(
    request: FastifyRequest<{ Body: ApiRequest<CreateCharger> }>,
    reply: FastifyReply
) {
    const request_id = request.body.request_id ?? crypto.randomUUID();
    const service = new ChargersService(request.server.db);
    const charger = await service.create(request.body.request_body, request.user);
    return reply.status(201).send({ message: 'Created', request_id, data: charger });
}

/**
 * Handle `PUT /chargers/:site_id/:charger_id`.
 */
export async function updateCharger(
    request: FastifyRequest<{ Params: { site_id: number; charger_id: number }; Body: ApiRequest<UpdateCharger> }>,
    reply: FastifyReply
) {
    const request_id = request.body.request_id ?? crypto.randomUUID();
    const service = new ChargersService(request.server.db);
    const charger = await service.update(request.params.site_id, request.params.charger_id, request.body.request_body, request.user);
    return reply.send({ message: 'OK', request_id, data: charger });
}

/**
 * Handle `DELETE /chargers/:site_id/:charger_id`.
 */
export async function deleteCharger(
    request: FastifyRequest<{ Params: { site_id: number; charger_id: number } }>,
    reply: FastifyReply
) {
    const request_id = crypto.randomUUID();
    const service = new ChargersService(request.server.db);
    await service.delete(request.params.site_id, request.params.charger_id, request.user);
    return reply.send({ message: 'Deleted', request_id, data: {} });
}
