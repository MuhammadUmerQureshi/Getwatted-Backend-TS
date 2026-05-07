/**
 * HTTP controllers for the drivers-groups module.
 *
 * @remarks
 * Controllers are the thin glue between Fastify and the service layer:
 * they parse the validated request, delegate business logic to
 * {@link ../drivers-groups.service.js | DriverGroupsService}, and
 * shape the outgoing response envelope. No I/O, validation, or domain
 * logic belongs here.
 *
 * Each handler instantiates a fresh {@link DriverGroupsService} per
 * request using `request.server.db`, and generates (or carries
 * through) a unique `request_id` for cross-log correlation. Write
 * handlers fall back to `request.body.request_id` so a client-supplied
 * id is preserved end-to-end.
 *
 * @packageDocumentation
 */

import type { FastifyRequest, FastifyReply } from 'fastify';
import { DriverGroupsService } from './drivers-groups.service.js';
import type { ApiRequest } from '../../types/api.types.js';
import type { CreateDriverGroup, UpdateDriverGroup } from './drivers-groups.types.js';

/**
 * Handle `GET /drivers-groups`.
 */
export async function listDriverGroups(request: FastifyRequest, reply: FastifyReply) {
    const request_id = crypto.randomUUID();
    const service = new DriverGroupsService(request.server.db);
    const groups = await service.getAll(request.user);
    return reply.send({ message: 'OK', request_id, data: groups });
}

/**
 * Handle `GET /drivers-groups/:id`.
 */
export async function getDriverGroupById(
    request: FastifyRequest<{ Params: { id: number } }>,
    reply: FastifyReply
) {
    const request_id = crypto.randomUUID();
    const service = new DriverGroupsService(request.server.db);
    const group = await service.getById(request.params.id, request.user);
    return reply.send({ message: 'OK', request_id, data: group });
}

/**
 * Handle `POST /drivers-groups`.
 */
export async function createDriverGroup(
    request: FastifyRequest<{ Body: ApiRequest<CreateDriverGroup> }>,
    reply: FastifyReply
) {
    const request_id = request.body.request_id ?? crypto.randomUUID();
    const service = new DriverGroupsService(request.server.db);
    const group = await service.create(request.body.request_body, request.user);
    return reply.status(201).send({ message: 'Created', request_id, data: group });
}

/**
 * Handle `PUT /drivers-groups/:id`.
 */
export async function updateDriverGroup(
    request: FastifyRequest<{ Params: { id: number }; Body: ApiRequest<UpdateDriverGroup> }>,
    reply: FastifyReply
) {
    const request_id = request.body.request_id ?? crypto.randomUUID();
    const service = new DriverGroupsService(request.server.db);
    const group = await service.update(request.params.id, request.body.request_body, request.user);
    return reply.send({ message: 'OK', request_id, data: group });
}

/**
 * Handle `DELETE /drivers-groups/:id`.
 */
export async function deleteDriverGroup(
    request: FastifyRequest<{ Params: { id: number } }>,
    reply: FastifyReply
) {
    const request_id = crypto.randomUUID();
    const service = new DriverGroupsService(request.server.db);
    await service.delete(request.params.id, request.user);
    return reply.send({ message: 'Deleted', request_id, data: {} });
}
