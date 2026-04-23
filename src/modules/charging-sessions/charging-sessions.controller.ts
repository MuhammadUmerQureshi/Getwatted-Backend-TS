import type { FastifyRequest, FastifyReply } from 'fastify';
import { ChargingSessionsService } from './charging-sessions.service.js';
import type { ApiRequest } from '../../types/api.types.js';
import type { CreateChargingSessionBody, UpdateChargingSessionBody } from './charging-sessions.types.js';

export async function listChargingSessions(request: FastifyRequest, reply: FastifyReply) {
    const request_id = crypto.randomUUID();
    const service = new ChargingSessionsService(request.server.db);
    const sessions = await service.getAll(request.user);
    return reply.send({ message: 'OK', request_id, data: sessions });
}

export async function getChargingSessionById(
    request: FastifyRequest<{ Params: { id: number } }>,
    reply: FastifyReply
) {
    const request_id = crypto.randomUUID();
    const service = new ChargingSessionsService(request.server.db);
    const session = await service.getById(request.params.id, request.user);
    return reply.send({ message: 'OK', request_id, data: session });
}

export async function createChargingSession(
    request: FastifyRequest<{ Body: ApiRequest<CreateChargingSessionBody> }>,
    reply: FastifyReply
) {
    const request_id = crypto.randomUUID();
    const service = new ChargingSessionsService(request.server.db);
    const session = await service.create(request.body.request_body, request.user);
    return reply.status(201).send({ message: 'Created', request_id, data: session });
}

export async function updateChargingSession(
    request: FastifyRequest<{ Params: { id: number }; Body: ApiRequest<UpdateChargingSessionBody> }>,
    reply: FastifyReply
) {
    const request_id = crypto.randomUUID();
    const service = new ChargingSessionsService(request.server.db);
    const session = await service.update(request.params.id, request.body.request_body, request.user);
    return reply.send({ message: 'OK', request_id, data: session });
}

export async function deleteChargingSession(
    request: FastifyRequest<{ Params: { id: number } }>,
    reply: FastifyReply
) {
    const request_id = crypto.randomUUID();
    const service = new ChargingSessionsService(request.server.db);
    await service.delete(request.params.id, request.user);
    return reply.send({ message: 'Deleted', request_id, data: {} });
}