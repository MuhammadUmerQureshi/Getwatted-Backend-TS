/**
 * HTTP controllers for the companies module.
 *
 * @remarks
 * Controllers are the thin glue between Fastify and the service layer:
 * they parse the validated request, delegate business logic to
 * {@link ../companies.service.js | CompaniesService}, and shape the
 * outgoing response envelope. No I/O, validation, or domain logic
 * belongs here.
 *
 * Each handler instantiates a fresh {@link CompaniesService} per request
 * using `request.server.db`, and generates a unique `request_id` for
 * cross-log correlation.
 *
 * @packageDocumentation
 */

import type { FastifyRequest, FastifyReply } from 'fastify';
import { CompaniesService } from './companies.service.js';
import type { ApiRequest } from '../../types/api.types.js';
import type { CreateCompany, UpdateCompany } from './companies.types.js';

/**
 * Handle `GET /companies`.
 *
 * @param request - Fastify request. The authenticated user is read from
 *                  `request.user`, populated by the global authenticate hook.
 * @param reply - Fastify reply used to emit the JSON response.
 * @returns The sent reply with shape `{ message, request_id, data: Company[] }`.
 *
 * @remarks
 * Tenant scoping is applied inside
 * {@link ../companies.service.js | CompaniesService.getAll}: `super_admin`
 * sees all companies; everyone else sees only their own.
 */
export async function listCompanies(request: FastifyRequest, reply: FastifyReply) {
    const request_id = crypto.randomUUID();
    const service = new CompaniesService(request.server.db);
    const companies = await service.getAll(request.user);
    return reply.send({ message: 'OK', request_id, data: companies });
}

/**
 * Handle `GET /companies/:id`.
 *
 * @param request - Fastify request. `request.params.id` is coerced to
 *                  `number` by the schema's `idParam`.
 * @param reply - Fastify reply used to emit the JSON response.
 * @returns The sent reply with shape `{ message, request_id, data: Company }`.
 *
 * @throws {@link ForbiddenError} Propagated from the service when the
 *         caller is scoped to a different tenant.
 * @throws {@link NotFoundError} Propagated from the service when no row exists.
 */
export async function getCompanyById(
    request: FastifyRequest<{ Params: { id: number } }>,
    reply: FastifyReply
) {
    const request_id = crypto.randomUUID();
    const service = new CompaniesService(request.server.db);
    const company = await service.getById(request.params.id, request.user);
    return reply.send({ message: 'OK', request_id, data: company });
}

/**
 * Handle `POST /companies`.
 *
 * @param request - Fastify request whose body is the standard
 *                  {@link ApiRequest} envelope wrapping a
 *                  {@link CreateCompany}. Schema validation has
 *                  already enforced that `request_body.company_name` is
 *                  present and non-empty.
 * @param reply - Fastify reply used to emit the JSON response.
 * @returns The sent reply with status `201` and shape
 *          `{ message: 'Created', request_id, data: Company }`.
 *
 * @throws {@link ConflictError} Propagated from the service when a company
 *         with the same name already exists.
 */
export async function createCompany(
    request: FastifyRequest<{ Body: ApiRequest<CreateCompany> }>,
    reply: FastifyReply
) {
    const request_id = request.body.request_id ?? crypto.randomUUID();
    const service = new CompaniesService(request.server.db);
    const company = await service.create(request.body.request_body);
    return reply.status(201).send({ message: 'Created', request_id, data: company });
}

/**
 * Handle `PUT /companies/:id`.
 *
 * @param request - Fastify request with the company id in `params` and the
 *                  partial update payload nested under `body.request_body`.
 * @param reply - Fastify reply used to emit the JSON response.
 * @returns The sent reply with shape `{ message, request_id, data: Company }`.
 *
 * @throws {@link ForbiddenError} Propagated from the service when the
 *         caller is scoped to a different tenant.
 * @throws {@link NotFoundError} Propagated from the service when no row exists.
 * @throws {@link ConflictError} Propagated from the service when the new
 *         `company_name` collides with an existing row.
 */
export async function updateCompany(
    request: FastifyRequest<{ Params: { id: number }; Body: ApiRequest<UpdateCompany> }>,
    reply: FastifyReply
) {
    const request_id = request.body.request_id ?? crypto.randomUUID();
    const service = new CompaniesService(request.server.db);
    const company = await service.update(request.params.id, request.body.request_body, request.user);
    return reply.send({ message: 'OK', request_id, data: company });
}

/**
 * Handle `DELETE /companies/:id`.
 *
 * @param request - Fastify request with the company id in `params`.
 * @param reply - Fastify reply used to emit the JSON response.
 * @returns The sent reply with shape `{ message: 'Deleted', request_id, data: {} }`.
 *
 * @throws {@link NotFoundError} Propagated from the service when no row exists.
 * @throws {@link ConflictError} Propagated from the service when the
 *         company has dependent rows that block deletion.
 */
export async function deleteCompany(
    request: FastifyRequest<{ Params: { id: number } }>,
    reply: FastifyReply
) {
    const request_id = crypto.randomUUID();
    const service = new CompaniesService(request.server.db);
    await service.delete(request.params.id);
    return reply.send({ message: 'Deleted', request_id, data: {} });
}