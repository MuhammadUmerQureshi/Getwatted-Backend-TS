/**
 * HTTP controllers for the drivers module.
 *
 * @remarks
 * Controllers are the thin glue between Fastify and the service layer:
 * they parse the validated request, delegate business logic to
 * {@link ../drivers.service.js | DriversService}, and shape the
 * outgoing response envelope. No I/O, validation, or domain logic
 * belongs here.
 *
 * The drivers module exposes only GET / PUT / DELETE: there is no
 * `POST` controller because driver rows are inserted by the users
 * module's Keycloak saga, not via this module.
 *
 * Each handler instantiates a fresh {@link DriversService} per request
 * using `request.server.db`, and generates (or carries through) a
 * unique `request_id` for cross-log correlation. The PUT handler
 * falls back to `request.body.request_id` so a client-supplied id is
 * preserved end-to-end.
 *
 * @packageDocumentation
 */

import type { FastifyRequest, FastifyReply } from 'fastify';
import { DriversService } from './drivers.service.js';
import type { ApiRequest } from '../../types/api.types.js';
import type { UpdateDriver } from './drivers.types.js';

/**
 * Handle `GET /drivers`.
 *
 * @returns The sent reply with shape `{ message, request_id, data: Driver[] }`.
 *
 * @remarks
 * Tenant scoping is applied inside
 * {@link ../drivers.service.js | DriversService.getAll}: super-admins
 * see all drivers, everyone else sees their tenant's drivers. The
 * driver-self-access rule is enforced on the single-row paths.
 */
export async function listDrivers(request: FastifyRequest, reply: FastifyReply) {
    const request_id = crypto.randomUUID();
    const service = new DriversService(request.server.db);
    const drivers = await service.getAll(request.user);
    return reply.send({ message: 'OK', request_id, data: drivers });
}

/**
 * Handle `GET /drivers/:id`.
 *
 * @returns The sent reply with shape `{ message, request_id, data: Driver }`.
 *
 * @throws {@link NotFoundError} Propagated from the service when no row exists.
 * @throws {@link ForbiddenError} Propagated from the service when the
 *         caller cannot access the target row.
 */
export async function getDriverById(
    request: FastifyRequest<{ Params: { id: number } }>,
    reply: FastifyReply
) {
    const request_id = crypto.randomUUID();
    const service = new DriversService(request.server.db);
    const driver = await service.getById(request.params.id, request.user);
    return reply.send({ message: 'OK', request_id, data: driver });
}

/**
 * Handle `PUT /drivers/:id`.
 *
 * @returns The sent reply with shape `{ message, request_id, data: Driver }`.
 *
 * @throws {@link NotFoundError} Propagated from the service when no row
 *         exists, or when the supplied `driver_group_id` does not exist.
 * @throws {@link ForbiddenError} Propagated from the service when the
 *         caller cannot mutate the target row.
 * @throws {@link BadRequestError} Propagated from the service when the
 *         supplied `driver_group_id` belongs to a different company.
 */
export async function updateDriver(
    request: FastifyRequest<{ Params: { id: number }; Body: ApiRequest<UpdateDriver> }>,
    reply: FastifyReply
) {
    const request_id = request.body.request_id ?? crypto.randomUUID();
    const service = new DriversService(request.server.db);
    const driver = await service.update(request.params.id, request.body.request_body, request.user);
    return reply.send({ message: 'OK', request_id, data: driver });
}

/**
 * Handle `DELETE /drivers/:id`.
 *
 * @returns The sent reply with shape `{ message: 'Deleted', request_id, data: {} }`.
 *
 * @throws {@link NotFoundError} Propagated from the service when no row exists.
 * @throws {@link ForbiddenError} Propagated from the service when the
 *         caller cannot mutate the target row.
 * @throws {@link ConflictError} Propagated from the service when the
 *         driver has dependent rows that block deletion.
 */
export async function deleteDriver(
    request: FastifyRequest<{ Params: { id: number } }>,
    reply: FastifyReply
) {
    const request_id = crypto.randomUUID();
    const service = new DriversService(request.server.db);
    await service.delete(request.params.id, request.user);
    return reply.send({ message: 'Deleted', request_id, data: {} });
}
