import type { FastifyRequest, FastifyReply } from 'fastify';
import { SiteGroupsService } from './site-groups.service.js';
import type { ApiRequest } from '../../types/api.types.js';
import type { CreateSiteGroupBody, UpdateSiteGroupBody } from './site-groups.types.js';

export async function listSiteGroups(request: FastifyRequest, reply: FastifyReply) {
    const request_id = crypto.randomUUID();
    const service = new SiteGroupsService(request.server.db);
    const groups = await service.getAll(request.user);
    return reply.send({ message: 'OK', request_id, data: groups });
}

export async function getSiteGroupById(
    request: FastifyRequest<{ Params: { id: number } }>,
    reply: FastifyReply
) {
    const request_id = crypto.randomUUID();
    const service = new SiteGroupsService(request.server.db);
    const group = await service.getById(request.params.id, request.user);
    return reply.send({ message: 'OK', request_id, data: group });
}

export async function createSiteGroup(
    request: FastifyRequest<{ Body: ApiRequest<CreateSiteGroupBody> }>,
    reply: FastifyReply
) {
    const request_id = crypto.randomUUID();
    const service = new SiteGroupsService(request.server.db);
    const group = await service.create(request.body.request_body, request.user);
    return reply.status(201).send({ message: 'Created', request_id, data: group });
}

export async function updateSiteGroup(
    request: FastifyRequest<{ Params: { id: number }; Body: ApiRequest<UpdateSiteGroupBody> }>,
    reply: FastifyReply
) {
    const request_id = crypto.randomUUID();
    const service = new SiteGroupsService(request.server.db);
    const group = await service.update(request.params.id, request.body.request_body, request.user);
    return reply.send({ message: 'OK', request_id, data: group });
}

export async function deleteSiteGroup(
    request: FastifyRequest<{ Params: { id: number } }>,
    reply: FastifyReply
) {
    const request_id = crypto.randomUUID();
    const service = new SiteGroupsService(request.server.db);
    await service.delete(request.params.id, request.user);
    return reply.send({ message: 'Deleted', request_id, data: {} });
}