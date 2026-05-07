/**
 * HTTP controllers for the sites module.
 *
 * @remarks
 * Controllers are the thin glue between Fastify and the service layer:
 * they parse the validated request, delegate business logic to
 * {@link ../sites.service.js | SitesService}, and shape the outgoing
 * response envelope. No I/O, validation, or domain logic belongs here.
 *
 * Each handler instantiates a fresh {@link SitesService} per request
 * using `request.server.db`, and generates (or carries through) a
 * unique `request_id` for cross-log correlation. Write handlers fall
 * back to `request.body.request_id` so a client-supplied id is
 * preserved end-to-end.
 *
 * @packageDocumentation
 */

import type { FastifyRequest, FastifyReply } from 'fastify';
import { SitesService } from './sites.service.js';
import type { ApiRequest } from '../../types/api.types.js';
import type { CreateSite, UpdateSite } from './sites.types.js';

/**
 * Handle `GET /sites`.
 *
 * @param request - Fastify request. The authenticated user is read from
 *                  `request.user`, populated by the global authenticate hook.
 * @param reply - Fastify reply used to emit the JSON response.
 * @returns The sent reply with shape `{ message, request_id, data: Site[] }`.
 *
 * @remarks
 * Tenant scoping and the manager-role visibility rule are applied
 * inside {@link ../sites.service.js | SitesService.getAll}: super-admins
 * see every site, managers see only the sites whose group they are
 * assigned to, everyone else sees their tenant's sites.
 */
export async function listSites(request: FastifyRequest, reply: FastifyReply) {
    const request_id = crypto.randomUUID();
    const service = new SitesService(request.server.db);
    const sites = await service.getAll(request.user);
    return reply.send({ message: 'OK', request_id, data: sites });
}

/**
 * Handle `GET /sites/:id`.
 *
 * @param request - Fastify request. `request.params.id` is coerced to
 *                  `number` by the schema's `siteParamSchema`.
 * @param reply - Fastify reply used to emit the JSON response.
 * @returns The sent reply with shape `{ message, request_id, data: Site }`.
 *
 * @throws {@link NotFoundError} Propagated from the service when no row exists.
 * @throws {@link ForbiddenError} Propagated from the service when the
 *         caller is scoped to a different tenant, or when a manager is
 *         not assigned to the site's group.
 */
export async function getSiteById(
    request: FastifyRequest<{ Params: { id: number } }>,
    reply: FastifyReply
) {
    const request_id = crypto.randomUUID();
    const service = new SitesService(request.server.db);
    const site = await service.getById(request.params.id, request.user);
    return reply.send({ message: 'OK', request_id, data: site });
}

/**
 * Handle `POST /sites`.
 *
 * @param request - Fastify request whose body is the standard
 *                  {@link ApiRequest} envelope wrapping a
 *                  {@link CreateSite}. Schema validation has already
 *                  enforced that `site_name` and `site_group_id` are
 *                  present.
 * @param reply - Fastify reply used to emit the JSON response.
 * @returns The sent reply with status `201` and shape
 *          `{ message: 'Created', request_id, data: Site }`.
 *
 * @throws {@link BadRequestError} Propagated from the service when a
 *         super-admin caller omits `site_company_id`, or when the
 *         supplied `site_group_id` belongs to a different company.
 * @throws {@link NotFoundError} Propagated from the service when the
 *         supplied `site_group_id` does not exist.
 * @throws {@link ConflictError} Propagated from the service when a site
 *         with the same name already exists in the chosen tenant.
 */
export async function createSite(
    request: FastifyRequest<{ Body: ApiRequest<CreateSite> }>,
    reply: FastifyReply
) {
    const request_id = request.body.request_id ?? crypto.randomUUID();
    const service = new SitesService(request.server.db);
    const site = await service.create(request.body.request_body, request.user);
    return reply.status(201).send({ message: 'Created', request_id, data: site });
}

/**
 * Handle `PUT /sites/:id`.
 *
 * @param request - Fastify request with the site id in `params` and the
 *                  partial update payload nested under `body.request_body`.
 * @param reply - Fastify reply used to emit the JSON response.
 * @returns The sent reply with shape `{ message, request_id, data: Site }`.
 *
 * @throws {@link NotFoundError} Propagated from the service when no row exists.
 * @throws {@link ForbiddenError} Propagated from the service when the
 *         caller is scoped to a different tenant.
 * @throws {@link BadRequestError} Propagated from the service when a
 *         re-pointed `site_group_id` belongs to a different company.
 * @throws {@link ConflictError} Propagated from the service when the new
 *         `site_name` collides with an existing row in the same tenant.
 */
export async function updateSite(
    request: FastifyRequest<{ Params: { id: number }; Body: ApiRequest<UpdateSite> }>,
    reply: FastifyReply
) {
    const request_id = request.body.request_id ?? crypto.randomUUID();
    const service = new SitesService(request.server.db);
    const site = await service.update(request.params.id, request.body.request_body, request.user);
    return reply.send({ message: 'OK', request_id, data: site });
}

/**
 * Handle `DELETE /sites/:id`.
 *
 * @param request - Fastify request with the site id in `params`.
 * @param reply - Fastify reply used to emit the JSON response.
 * @returns The sent reply with shape `{ message: 'Deleted', request_id, data: {} }`.
 *
 * @throws {@link NotFoundError} Propagated from the service when no row exists.
 * @throws {@link ForbiddenError} Propagated from the service when the
 *         caller is scoped to a different tenant.
 * @throws {@link ConflictError} Propagated from the service when the
 *         site has dependent rows that block deletion.
 */
export async function deleteSite(
    request: FastifyRequest<{ Params: { id: number } }>,
    reply: FastifyReply
) {
    const request_id = crypto.randomUUID();
    const service = new SitesService(request.server.db);
    await service.delete(request.params.id, request.user);
    return reply.send({ message: 'Deleted', request_id, data: {} });
}
