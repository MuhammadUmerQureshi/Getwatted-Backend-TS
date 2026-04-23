import type { FastifyRequest, FastifyReply } from 'fastify';
import { DriversService } from './drivers.service.js';
import type { ApiRequest } from '../../types/api.types.js';
import type { UpdateDriverBody } from './drivers.types.js';

export async function listDrivers(request: FastifyRequest, reply: FastifyReply) {
    const request_id = crypto.randomUUID();
    const service = new DriversService(request.server.db);
    const drivers = await service.getAll(request.user);
    return reply.send({ message: 'OK', request_id, data: drivers });
}

export async function getDriverById(
    request: FastifyRequest<{ Params: { id: number } }>,
    reply: FastifyReply
) {
    const request_id = crypto.randomUUID();
    const service = new DriversService(request.server.db);
    const driver = await service.getById(request.params.id, request.user);
    return reply.send({ message: 'OK', request_id, data: driver });
}

export async function updateDriver(
    request: FastifyRequest<{ Params: { id: number }; Body: ApiRequest<UpdateDriverBody> }>,
    reply: FastifyReply
) {
    const request_id = crypto.randomUUID();
    const service = new DriversService(request.server.db);
    const driver = await service.update(request.params.id, request.body.request_body, request.user);
    return reply.send({ message: 'OK', request_id, data: driver });
}

export async function deleteDriver(
    request: FastifyRequest<{ Params: { id: number } }>,
    reply: FastifyReply
) {
    const request_id = crypto.randomUUID();
    const service = new DriversService(request.server.db);
    await service.delete(request.params.id, request.user);
    return reply.send({ message: 'Deleted', request_id, data: {} });
}