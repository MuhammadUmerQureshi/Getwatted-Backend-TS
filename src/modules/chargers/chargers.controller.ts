import type { FastifyRequest, FastifyReply } from 'fastify';
import { ChargersService } from './chargers.service.js';
import type { ApiRequest } from '../../types/api.types.js';
import type { CreateChargerBody, UpdateChargerBody } from './chargers.types.js';

export async function listChargers(request: FastifyRequest, reply: FastifyReply) {
    const request_id = crypto.randomUUID();
    const service = new ChargersService(request.server.db);
    const chargers = await service.getAll(request.user);
    return reply.send({ message: 'OK', request_id, data: chargers });
}

export async function getChargerById(
    request: FastifyRequest<{ Params: { site_id: number; charger_id: number } }>,
    reply: FastifyReply
) {
    const request_id = crypto.randomUUID();
    const service = new ChargersService(request.server.db);
    const charger = await service.getById(request.params.site_id, request.params.charger_id, request.user);
    return reply.send({ message: 'OK', request_id, data: charger });
}

export async function createCharger(
    request: FastifyRequest<{ Body: ApiRequest<CreateChargerBody> }>,
    reply: FastifyReply
) {
    const request_id = crypto.randomUUID();
    const service = new ChargersService(request.server.db);
    const charger = await service.create(request.body.request_body, request.user);
    return reply.status(201).send({ message: 'Created', request_id, data: charger });
}

export async function updateCharger(
    request: FastifyRequest<{ Params: { site_id: number; charger_id: number }; Body: ApiRequest<UpdateChargerBody> }>,
    reply: FastifyReply
) {
    const request_id = crypto.randomUUID();
    const service = new ChargersService(request.server.db);
    const charger = await service.update(request.params.site_id, request.params.charger_id, request.body.request_body, request.user);
    return reply.send({ message: 'OK', request_id, data: charger });
}

export async function deleteCharger(
    request: FastifyRequest<{ Params: { site_id: number; charger_id: number } }>,
    reply: FastifyReply
) {
    const request_id = crypto.randomUUID();
    const service = new ChargersService(request.server.db);
    await service.delete(request.params.site_id, request.params.charger_id, request.user);
    return reply.send({ message: 'Deleted', request_id, data: {} });
}
