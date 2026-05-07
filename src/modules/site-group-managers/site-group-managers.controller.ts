/**
 * HTTP controllers for the site-group-managers module.
 *
 * @remarks
 * Controllers are the thin glue between Fastify and the service layer:
 * they parse the validated request, delegate business logic to
 * {@link ../site-group-managers.service.js | SiteGroupManagersService},
 * and shape the outgoing response envelope. No I/O, validation, or
 * domain logic belongs here.
 *
 * Each handler instantiates a fresh {@link SiteGroupManagersService}
 * per request using `request.server.db`, and generates (or carries
 * through) a unique `request_id` for cross-log correlation. Write
 * handlers fall back to `request.body.request_id` so a client-supplied
 * id is preserved end-to-end.
 *
 * @packageDocumentation
 */

import type { FastifyRequest, FastifyReply } from 'fastify';
import { SiteGroupManagersService } from './site-group-managers.service.js';
import type { ApiRequest } from '../../types/api.types.js';
import type { CreateSiteGroupManager, UpdateSiteGroupManager } from './site-group-managers.types.js';

/**
 * Handle `GET /site-group-managers`.
 *
 * @returns The sent reply with shape `{ message, request_id, data: SiteGroupManager[] }`.
 *
 * @remarks
 * Tenant scoping and the manager-self-access rule are applied inside
 * {@link ../site-group-managers.service.js | SiteGroupManagersService.getAll}.
 */
export async function listSiteGroupManagers(request: FastifyRequest, reply: FastifyReply) {
    const request_id = crypto.randomUUID();
    const service = new SiteGroupManagersService(request.server.db);
    const records = await service.getAll(request.user);
    return reply.send({ message: 'OK', request_id, data: records });
}

/**
 * Handle `GET /site-group-managers/:id`.
 *
 * @returns The sent reply with shape `{ message, request_id, data: SiteGroupManager }`.
 *
 * @throws {@link NotFoundError} Propagated from the service when no row exists.
 * @throws {@link ForbiddenError} Propagated from the service when the
 *         caller is scoped to a different tenant or, for managers, when
 *         the assignment is not theirs.
 */
export async function getSiteGroupManagerById(
    request: FastifyRequest<{ Params: { id: number } }>,
    reply: FastifyReply
) {
    const request_id = crypto.randomUUID();
    const service = new SiteGroupManagersService(request.server.db);
    const record = await service.getById(request.params.id, request.user);
    return reply.send({ message: 'OK', request_id, data: record });
}

/**
 * Handle `POST /site-group-managers`.
 *
 * @returns The sent reply with status `201` and shape
 *          `{ message: 'Created', request_id, data: SiteGroupManager }`.
 *
 * @throws {@link BadRequestError} Propagated from the service when the
 *         supplied group does not belong to the caller's tenant or
 *         the supplied user does not have the `manager` role.
 * @throws {@link NotFoundError} Propagated from the service when the
 *         supplied group or user does not exist.
 * @throws {@link ConflictError} Propagated from the service when the
 *         (group, user) pair is already assigned.
 */
export async function createSiteGroupManager(
    request: FastifyRequest<{ Body: ApiRequest<CreateSiteGroupManager> }>,
    reply: FastifyReply
) {
    const request_id = request.body.request_id ?? crypto.randomUUID();
    const service = new SiteGroupManagersService(request.server.db);
    const record = await service.create(request.body.request_body, request.user);
    return reply.status(201).send({ message: 'Created', request_id, data: record });
}

/**
 * Handle `PUT /site-group-managers/:id`.
 *
 * @returns The sent reply with shape `{ message, request_id, data: SiteGroupManager }`.
 *
 * @throws {@link NotFoundError} Propagated from the service when no row exists.
 * @throws {@link ForbiddenError} Propagated from the service when the
 *         caller cannot mutate the target row (cross-tenant, or
 *         manager touching someone else's assignment).
 */
export async function updateSiteGroupManager(
    request: FastifyRequest<{ Params: { id: number }; Body: ApiRequest<UpdateSiteGroupManager> }>,
    reply: FastifyReply
) {
    const request_id = request.body.request_id ?? crypto.randomUUID();
    const service = new SiteGroupManagersService(request.server.db);
    const record = await service.update(request.params.id, request.body.request_body, request.user);
    return reply.send({ message: 'OK', request_id, data: record });
}

/**
 * Handle `DELETE /site-group-managers/:id`.
 *
 * @returns The sent reply with shape `{ message: 'Deleted', request_id, data: {} }`.
 *
 * @throws {@link NotFoundError} Propagated from the service when no row exists.
 * @throws {@link ForbiddenError} Propagated from the service when the
 *         caller cannot mutate the target row.
 */
export async function deleteSiteGroupManager(
    request: FastifyRequest<{ Params: { id: number } }>,
    reply: FastifyReply
) {
    const request_id = crypto.randomUUID();
    const service = new SiteGroupManagersService(request.server.db);
    await service.delete(request.params.id, request.user);
    return reply.send({ message: 'Deleted', request_id, data: {} });
}
