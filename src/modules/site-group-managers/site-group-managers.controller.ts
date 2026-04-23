import type { FastifyRequest, FastifyReply } from 'fastify';
import { SiteGroupManagersService } from './site-group-managers.service.js';
import type { ApiRequest } from '../../types/api.types.js';
import type { CreateSiteGroupManagerBody, UpdateSiteGroupManagerBody } from './site-group-managers.types.js';

export async function listSiteGroupManagers(request: FastifyRequest, reply: FastifyReply) {
    const request_id = crypto.randomUUID();
    const service = new SiteGroupManagersService(request.server.db);
    const records = await service.getAll(request.user);
    return reply.send({ message: 'OK', request_id, data: records });
}

export async function getSiteGroupManagerById(
    request: FastifyRequest<{ Params: { id: number } }>,
    reply: FastifyReply
) {
    const request_id = crypto.randomUUID();
    const service = new SiteGroupManagersService(request.server.db);
    const record = await service.getById(request.params.id, request.user);
    return reply.send({ message: 'OK', request_id, data: record });
}

export async function createSiteGroupManager(
    request: FastifyRequest<{ Body: ApiRequest<CreateSiteGroupManagerBody> }>,
    reply: FastifyReply
) {
    const request_id = crypto.randomUUID();
    const service = new SiteGroupManagersService(request.server.db);
    const record = await service.create(request.body.request_body, request.user);
    return reply.status(201).send({ message: 'Created', request_id, data: record });
}

export async function updateSiteGroupManager(
    request: FastifyRequest<{ Params: { id: number }; Body: ApiRequest<UpdateSiteGroupManagerBody> }>,
    reply: FastifyReply
) {
    const request_id = crypto.randomUUID();
    const service = new SiteGroupManagersService(request.server.db);
    const record = await service.update(request.params.id, request.body.request_body, request.user);
    return reply.send({ message: 'OK', request_id, data: record });
}

export async function deleteSiteGroupManager(
    request: FastifyRequest<{ Params: { id: number } }>,
    reply: FastifyReply
) {
    const request_id = crypto.randomUUID();
    const service = new SiteGroupManagersService(request.server.db);
    await service.delete(request.params.id, request.user);
    return reply.send({ message: 'Deleted', request_id, data: {} });
}