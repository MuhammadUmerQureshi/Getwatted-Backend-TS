/**
 * HTTP controllers for the site-groups module.
 *
 * @remarks
 * Controllers are the thin glue between Fastify and the service layer:
 * they parse the validated request, delegate business logic to
 * {@link ../site-groups.service.js | SiteGroupsService}, and shape the
 * outgoing response envelope. No I/O, validation, or domain logic
 * belongs here.
 *
 * Each handler instantiates a fresh {@link SiteGroupsService} per
 * request using `request.server.db`, and either reuses the
 * client-supplied `request_id` (for POST/PUT) or generates a fresh one
 * for cross-log correlation.
 *
 * @packageDocumentation
 */

import type { FastifyRequest, FastifyReply } from 'fastify';
import { SiteGroupsService } from './site-groups.service.js';
import type { ApiRequest } from '../../types/api.types.js';
import type { CreateSiteGroup, UpdateSiteGroup } from './site-groups.types.js';

/**
 * Handle `GET /site-groups`.
 *
 * @param request - Fastify request. `request.user` is populated by the
 *                  authenticate hook on the parent scope.
 * @param reply - Fastify reply used to emit the JSON response.
 * @returns The sent reply with shape `{ message, request_id, data: SiteGroup[] }`.
 *
 * @remarks
 * The service applies role-based filtering: super-admins see every
 * group; managers see only their assigned groups; everyone else sees
 * their tenant's groups.
 */
export async function listSiteGroups(request: FastifyRequest, reply: FastifyReply) {
    const request_id = crypto.randomUUID();
    const service = new SiteGroupsService(request.server.db);
    const groups = await service.getAll(request.user);
    return reply.send({ message: 'OK', request_id, data: groups });
}

/**
 * Handle `GET /site-groups/:id`.
 *
 * @param request - Fastify request. `request.params.id` is coerced to
 *                  `number` by the schema's `idParam`.
 * @param reply - Fastify reply used to emit the JSON response.
 * @returns The sent reply with shape `{ message, request_id, data: SiteGroup }`.
 *
 * @throws {@link NotFoundError} Propagated from the service when no
 *         row exists.
 * @throws {@link ForbiddenError} Propagated from the service when a
 *         manager is not assigned to the group, or when a non-manager
 *         non-super-admin tries to read a group from another tenant.
 */
export async function getSiteGroupById(
    request: FastifyRequest<{ Params: { id: number } }>,
    reply: FastifyReply
) {
    const request_id = crypto.randomUUID();
    const service = new SiteGroupsService(request.server.db);
    const group = await service.getById(request.params.id, request.user);
    return reply.send({ message: 'OK', request_id, data: group });
}

/**
 * Handle `POST /site-groups`.
 *
 * @param request - Fastify request whose body is the standard
 *                  {@link ApiRequest} envelope wrapping a
 *                  {@link CreateSiteGroup}.
 * @param reply - Fastify reply used to emit the JSON response.
 * @returns The sent reply with status `201` and shape
 *          `{ message: 'Created', request_id, data: SiteGroup }`.
 *
 * @throws {@link BadRequestError} Propagated from the service when a
 *         super-admin omits `sites_group_company_id`.
 * @throws {@link ConflictError} Propagated from the service when a
 *         group with the same name exists in the chosen tenant.
 * @throws {@link NotFoundError} Propagated from the service when
 *         `sites_group_company_id` references a non-existent company.
 */
export async function createSiteGroup(
    request: FastifyRequest<{ Body: ApiRequest<CreateSiteGroup> }>,
    reply: FastifyReply
) {
    const request_id = request.body.request_id ?? crypto.randomUUID();
    const service = new SiteGroupsService(request.server.db);
    const group = await service.create(request.body.request_body, request.user);
    return reply.status(201).send({ message: 'Created', request_id, data: group });
}

/**
 * Handle `PUT /site-groups/:id`.
 *
 * @param request - Fastify request with the group id in `params` and
 *                  the partial update payload nested under
 *                  `body.request_body`.
 * @param reply - Fastify reply used to emit the JSON response.
 * @returns The sent reply with shape `{ message, request_id, data: SiteGroup }`.
 *
 * @throws {@link NotFoundError} Propagated from the service when no
 *         row exists or when `sites_group_company_id` references a
 *         non-existent company.
 * @throws {@link ForbiddenError} Propagated from the service when the
 *         caller is not a super-admin and the group belongs to another
 *         tenant.
 * @throws {@link ConflictError} Propagated from the service when
 *         renaming the group collides with another group in the same
 *         tenant.
 */
export async function updateSiteGroup(
    request: FastifyRequest<{ Params: { id: number }; Body: ApiRequest<UpdateSiteGroup> }>,
    reply: FastifyReply
) {
    const request_id = request.body.request_id ?? crypto.randomUUID();
    const service = new SiteGroupsService(request.server.db);
    const group = await service.update(request.params.id, request.body.request_body, request.user);
    return reply.send({ message: 'OK', request_id, data: group });
}

/**
 * Handle `DELETE /site-groups/:id`.
 *
 * @param request - Fastify request with the group id in `params`.
 * @param reply - Fastify reply used to emit the JSON response.
 * @returns The sent reply with shape `{ message: 'Deleted', request_id, data: {} }`.
 *
 * @throws {@link NotFoundError} Propagated from the service when no
 *         row exists.
 * @throws {@link ForbiddenError} Propagated from the service when the
 *         caller is not a super-admin and the group belongs to another
 *         tenant.
 * @throws {@link ConflictError} Propagated from the service when the
 *         group still has associated sites.
 */
export async function deleteSiteGroup(
    request: FastifyRequest<{ Params: { id: number } }>,
    reply: FastifyReply
) {
    const request_id = crypto.randomUUID();
    const service = new SiteGroupsService(request.server.db);
    await service.delete(request.params.id, request.user);
    return reply.send({ message: 'Deleted', request_id, data: {} });
}
