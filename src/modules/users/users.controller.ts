import type { FastifyRequest, FastifyReply } from 'fastify';
import { UsersService } from './users.service.js';
import type { ApiRequest } from '../../types/api.types.js';
import type { CreateUserBody, UpdateUserBody } from './users.types.js';

export async function listUsers(request: FastifyRequest, reply: FastifyReply) {
    const request_id = crypto.randomUUID();
    const service = new UsersService(request.server.db);
    const users = await service.getAll(request.user);
    return reply.send({ message: 'OK', request_id, data: users });
}

export async function getUserById(
    request: FastifyRequest<{ Params: { id: string } }>,
    reply: FastifyReply
) {
    const request_id = crypto.randomUUID();
    const service = new UsersService(request.server.db);
    const user = await service.getById(request.params.id, request.user);
    return reply.send({ message: 'OK', request_id, data: user });
}

export async function createUser(
    request: FastifyRequest<{ Body: ApiRequest<CreateUserBody> }>,
    reply: FastifyReply
) {
    const request_id = crypto.randomUUID();
    const service = new UsersService(request.server.db);
    const user = await service.create(request.body.request_body, request.user);
    return reply.status(201).send({ message: 'Created', request_id, data: user });
}

export async function updateUser(
    request: FastifyRequest<{ Params: { id: string }; Body: ApiRequest<UpdateUserBody> }>,
    reply: FastifyReply
) {
    const request_id = crypto.randomUUID();
    const service = new UsersService(request.server.db);
    const user = await service.update(request.params.id, request.body.request_body, request.user);
    return reply.send({ message: 'OK', request_id, data: user });
}

export async function deleteUser(
    request: FastifyRequest<{ Params: { id: string } }>,
    reply: FastifyReply
) {
    const request_id = crypto.randomUUID();
    const service = new UsersService(request.server.db);
    await service.delete(request.params.id, request.user);
    return reply.send({ message: 'Deleted', request_id, data: {} });
}