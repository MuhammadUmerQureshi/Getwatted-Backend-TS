import type { FastifyRequest, FastifyReply } from 'fastify';
import { PermissionsService } from './permissions.service.js';
import type { ApiRequest } from '../../types/api.types.js';
import type { CreatePermissionBody, UpdatePermissionBody } from './permissions.types.js';

export async function listPermissions(request: FastifyRequest, reply: FastifyReply) {
    const request_id = crypto.randomUUID();
    const service = new PermissionsService(request.server.db);
    const permissions = await service.getAll();
    return reply.send({ message: 'OK', request_id, data: permissions });
}

export async function getPermissionById(
    request: FastifyRequest<{ Params: { id: number } }>,
    reply: FastifyReply
) {
    const request_id = crypto.randomUUID();
    const service = new PermissionsService(request.server.db);
    const permission = await service.getById(request.params.id);
    return reply.send({ message: 'OK', request_id, data: permission });
}

export async function createPermission(
    request: FastifyRequest<{ Body: ApiRequest<CreatePermissionBody> }>,
    reply: FastifyReply
) {
    const request_id = crypto.randomUUID();
    const service = new PermissionsService(request.server.db);
    const permission = await service.create(request.body.request_body);
    return reply.status(201).send({ message: 'Created', request_id, data: permission });
}

export async function updatePermission(
    request: FastifyRequest<{ Params: { id: number }; Body: ApiRequest<UpdatePermissionBody> }>,
    reply: FastifyReply
) {
    const request_id = crypto.randomUUID();
    const service = new PermissionsService(request.server.db);
    const permission = await service.update(request.params.id, request.body.request_body);
    return reply.send({ message: 'OK', request_id, data: permission });
}

export async function deletePermission(
    request: FastifyRequest<{ Params: { id: number } }>,
    reply: FastifyReply
) {
    const request_id = crypto.randomUUID();
    const service = new PermissionsService(request.server.db);
    await service.delete(request.params.id);
    return reply.send({ message: 'Deleted', request_id, data: {} });
}