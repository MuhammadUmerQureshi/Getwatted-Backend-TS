import type { FastifyRequest, FastifyReply } from 'fastify';
import { RolePermissionsService } from './role-permissions.service.js';
import type { ApiRequest } from '../../types/api.types.js';
import type { CreateRolePermissionBody } from './role-permissions.types.js';

export async function listRolePermissions(request: FastifyRequest, reply: FastifyReply) {
    const request_id = crypto.randomUUID();
    const service = new RolePermissionsService(request.server.db);
    const rolePermissions = await service.getAll();
    return reply.send({ message: 'OK', request_id, data: rolePermissions });
}

export async function getRolePermissionById(
    request: FastifyRequest<{ Params: { id: number } }>,
    reply: FastifyReply
) {
    const request_id = crypto.randomUUID();
    const service = new RolePermissionsService(request.server.db);
    const rolePermission = await service.getById(request.params.id);
    return reply.send({ message: 'OK', request_id, data: rolePermission });
}

export async function createRolePermission(
    request: FastifyRequest<{ Body: ApiRequest<CreateRolePermissionBody> }>,
    reply: FastifyReply
) {
    const request_id = crypto.randomUUID();
    const service = new RolePermissionsService(request.server.db);
    const rolePermission = await service.create(request.body.request_body);
    return reply.status(201).send({ message: 'Created', request_id, data: rolePermission });
}

export async function deleteRolePermission(
    request: FastifyRequest<{ Params: { id: number } }>,
    reply: FastifyReply
) {
    const request_id = crypto.randomUUID();
    const service = new RolePermissionsService(request.server.db);
    await service.delete(request.params.id);
    return reply.send({ message: 'Deleted', request_id, data: {} });
}
