import type { FastifyRequest, FastifyReply } from 'fastify';
import { DriverGroupsService } from './drivers-groups.service.js';
import type { ApiRequest } from '../../types/api.types.js';
import type { CreateDriverGroupBody, UpdateDriverGroupBody } from './drivers-groups.types.js';

export async function listDriverGroups(request: FastifyRequest, reply: FastifyReply) {
    const request_id = crypto.randomUUID();
    const service = new DriverGroupsService(request.server.db);
    const groups = await service.getAll(request.user);
    return reply.send({ message: 'OK', request_id, data: groups });
}

export async function getDriverGroupById(
    request: FastifyRequest<{ Params: { id: number } }>,
    reply: FastifyReply
) {
    const request_id = crypto.randomUUID();
    const service = new DriverGroupsService(request.server.db);
    const group = await service.getById(request.params.id, request.user);
    return reply.send({ message: 'OK', request_id, data: group });
}

export async function createDriverGroup(
    request: FastifyRequest<{ Body: ApiRequest<CreateDriverGroupBody> }>,
    reply: FastifyReply
) {
    const request_id = crypto.randomUUID();
    const service = new DriverGroupsService(request.server.db);
    const group = await service.create(request.body.request_body, request.user);
    return reply.status(201).send({ message: 'Created', request_id, data: group });
}

export async function updateDriverGroup(
    request: FastifyRequest<{ Params: { id: number }; Body: ApiRequest<UpdateDriverGroupBody> }>,
    reply: FastifyReply
) {
    const request_id = crypto.randomUUID();
    const service = new DriverGroupsService(request.server.db);
    const group = await service.update(request.params.id, request.body.request_body, request.user);
    return reply.send({ message: 'OK', request_id, data: group });
}

export async function deleteDriverGroup(
    request: FastifyRequest<{ Params: { id: number } }>,
    reply: FastifyReply
) {
    const request_id = crypto.randomUUID();
    const service = new DriverGroupsService(request.server.db);
    await service.delete(request.params.id, request.user);
    return reply.send({ message: 'Deleted', request_id, data: {} });
}