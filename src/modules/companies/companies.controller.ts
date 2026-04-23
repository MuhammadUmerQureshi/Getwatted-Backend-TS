import type { FastifyRequest, FastifyReply } from 'fastify';
import { CompaniesService } from './companies.service.js';
import type { ApiRequest } from '../../types/api.types.js';
import type { CreateCompanyBody, UpdateCompanyBody } from './companies.types.js';

export async function listCompanies(request: FastifyRequest, reply: FastifyReply) {
    const request_id = crypto.randomUUID();
    const service = new CompaniesService(request.server.db);
    const companies = await service.getAll(request.user);
    return reply.send({ message: 'OK', request_id, data: companies });
}

export async function getCompanyById(
    request: FastifyRequest<{ Params: { id: number } }>,
    reply: FastifyReply
) {
    const request_id = crypto.randomUUID();
    const service = new CompaniesService(request.server.db);
    const company = await service.getById(request.params.id, request.user);
    return reply.send({ message: 'OK', request_id, data: company });
}

export async function createCompany(
    request: FastifyRequest<{ Body: ApiRequest<CreateCompanyBody> }>,
    reply: FastifyReply
) {
    const request_id = crypto.randomUUID();
    const service = new CompaniesService(request.server.db);
    const company = await service.create(request.body.request_body);
    return reply.status(201).send({ message: 'Created', request_id, data: company });
}

export async function updateCompany(
    request: FastifyRequest<{ Params: { id: number }; Body: ApiRequest<UpdateCompanyBody> }>,
    reply: FastifyReply
) {
    const request_id = crypto.randomUUID();
    const service = new CompaniesService(request.server.db);
    const company = await service.update(request.params.id, request.body.request_body, request.user);
    return reply.send({ message: 'OK', request_id, data: company });
}

export async function deleteCompany(
    request: FastifyRequest<{ Params: { id: number } }>,
    reply: FastifyReply
) {
    const request_id = crypto.randomUUID();
    const service = new CompaniesService(request.server.db);
    await service.delete(request.params.id);
    return reply.send({ message: 'Deleted', request_id, data: {} });
}
