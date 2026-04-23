import type { FastifyRequest, FastifyReply } from 'fastify';
import { UserRolesService } from './user-roles.service.js';
import type { ApiRequest } from '../../types/api.types.js';
import type { CreateUserRoleBody, UpdateUserRoleBody } from './user-roles.types.js';

export async function listUserRoles(request: FastifyRequest, reply: FastifyReply) {
    const request_id = crypto.randomUUID();
    const service = new UserRolesService(request.server.db);
    const roles = await service.getAll();
    return reply.send({ message: 'OK', request_id, data: roles });
}

export async function getUserRoleById(
    request: FastifyRequest<{ Params: { id: number } }>,
    reply: FastifyReply
) {
    const request_id = crypto.randomUUID();
    const service = new UserRolesService(request.server.db);
    const role = await service.getById(request.params.id);
    return reply.send({ message: 'OK', request_id, data: role });
}

export async function createUserRole(
    request: FastifyRequest<{ Body: ApiRequest<CreateUserRoleBody> }>,
    reply: FastifyReply
) {
    const request_id = crypto.randomUUID();
    const service = new UserRolesService(request.server.db);
    const role = await service.create(request.body.request_body);
    return reply.status(201).send({ message: 'Created', request_id, data: role });
}

export async function updateUserRole(
    request: FastifyRequest<{ Params: { id: number }; Body: ApiRequest<UpdateUserRoleBody> }>,
    reply: FastifyReply
) {
    const request_id = crypto.randomUUID();
    const service = new UserRolesService(request.server.db);
    const role = await service.update(request.params.id, request.body.request_body);
    return reply.send({ message: 'OK', request_id, data: role });
}

export async function deleteUserRole(
    request: FastifyRequest<{ Params: { id: number } }>,
    reply: FastifyReply
) {
    const request_id = crypto.randomUUID();
    const service = new UserRolesService(request.server.db);
    await service.delete(request.params.id);
    return reply.send({ message: 'Deleted', request_id, data: {} });
}