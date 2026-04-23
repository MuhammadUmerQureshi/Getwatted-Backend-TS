import type { FastifyRequest, FastifyReply } from 'fastify';
import { SitesService } from './sites.service.js';
import type { ApiRequest } from '../../types/api.types.js';
import type { CreateSiteBody, UpdateSiteBody } from './sites.types.js';

export async function listSites(request: FastifyRequest, reply: FastifyReply) {
    const request_id = crypto.randomUUID();
    const service = new SitesService(request.server.db);
    const sites = await service.getAll(request.user);
    return reply.send({ message: 'OK', request_id, data: sites });
}

export async function getSiteById(
    request: FastifyRequest<{ Params: { id: number } }>,
    reply: FastifyReply
) {
    const request_id = crypto.randomUUID();
    const service = new SitesService(request.server.db);
    const site = await service.getById(request.params.id, request.user);
    return reply.send({ message: 'OK', request_id, data: site });
}

export async function createSite(
    request: FastifyRequest<{ Body: ApiRequest<CreateSiteBody> }>,
    reply: FastifyReply
) {
    const request_id = crypto.randomUUID();
    const service = new SitesService(request.server.db);
    const site = await service.create(request.body.request_body, request.user);
    return reply.status(201).send({ message: 'Created', request_id, data: site });
}

export async function updateSite(
    request: FastifyRequest<{ Params: { id: number }; Body: ApiRequest<UpdateSiteBody> }>,
    reply: FastifyReply
) {
    const request_id = crypto.randomUUID();
    const service = new SitesService(request.server.db);
    const site = await service.update(request.params.id, request.body.request_body, request.user);
    return reply.send({ message: 'OK', request_id, data: site });
}

export async function deleteSite(
    request: FastifyRequest<{ Params: { id: number } }>,
    reply: FastifyReply
) {
    const request_id = crypto.randomUUID();
    const service = new SitesService(request.server.db);
    await service.delete(request.params.id, request.user);
    return reply.send({ message: 'Deleted', request_id, data: {} });
}