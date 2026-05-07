/**
 * HTTP controllers for the permissions module.
 *
 * @remarks
 * Controllers are the thin glue between Fastify and the service layer:
 * they parse the validated request, delegate business logic to
 * {@link ../permissions.service.js | PermissionsService}, and shape the
 * outgoing response envelope. No I/O, validation, or domain logic
 * belongs here.
 *
 * Each handler instantiates a fresh {@link PermissionsService} per
 * request using `request.server.db`, and either reuses the
 * client-supplied `request_id` (for POST/PUT) or generates a fresh one
 * for cross-log correlation.
 *
 * @packageDocumentation
 */

import type { FastifyRequest, FastifyReply } from 'fastify';
import { PermissionsService } from './permissions.service.js';
import type { ApiRequest } from '../../types/api.types.js';
import type { CreatePermission, UpdatePermission } from './permissions.types.js';

/**
 * Handle `GET /permissions`.
 *
 * @param request - Fastify request. The route is gated by the
 *                  `super_admin` role at the `preHandler` layer.
 * @param reply - Fastify reply used to emit the JSON response.
 * @returns The sent reply with shape `{ message, request_id, data: Permission[] }`.
 */
export async function listPermissions(request: FastifyRequest, reply: FastifyReply) {
    const request_id = crypto.randomUUID();
    const service = new PermissionsService(request.server.db);
    const permissions = await service.getAll();
    return reply.send({ message: 'OK', request_id, data: permissions });
}

/**
 * Handle `GET /permissions/:id`.
 *
 * @param request - Fastify request. `request.params.id` is coerced to
 *                  `number` by the schema's `idParam`.
 * @param reply - Fastify reply used to emit the JSON response.
 * @returns The sent reply with shape `{ message, request_id, data: Permission }`.
 *
 * @throws {@link NotFoundError} Propagated from the service when no row exists.
 */
export async function getPermissionById(
    request: FastifyRequest<{ Params: { id: number } }>,
    reply: FastifyReply
) {
    const request_id = crypto.randomUUID();
    const service = new PermissionsService(request.server.db);
    const permission = await service.getById(request.params.id);
    return reply.send({ message: 'OK', request_id, data: permission });
}

/**
 * Handle `POST /permissions`.
 *
 * @param request - Fastify request whose body is the standard
 *                  {@link ApiRequest} envelope wrapping a
 *                  {@link CreatePermission}. Schema validation has
 *                  already enforced presence of `resource_name` and
 *                  the `operation` enum.
 * @param reply - Fastify reply used to emit the JSON response.
 * @returns The sent reply with status `201` and shape
 *          `{ message: 'Created', request_id, data: Permission }`.
 *
 * @throws {@link ConflictError} Propagated from the service when a
 *         permission with the same `(resource_name, operation)` pair
 *         already exists.
 */
export async function createPermission(
    request: FastifyRequest<{ Body: ApiRequest<CreatePermission> }>,
    reply: FastifyReply
) {
    const request_id = request.body.request_id ?? crypto.randomUUID();
    const service = new PermissionsService(request.server.db);
    const permission = await service.create(request.body.request_body);
    return reply.status(201).send({ message: 'Created', request_id, data: permission });
}

/**
 * Handle `PUT /permissions/:id`.
 *
 * @param request - Fastify request with the permission id in `params`
 *                  and the partial update payload nested under
 *                  `body.request_body`.
 * @param reply - Fastify reply used to emit the JSON response.
 * @returns The sent reply with shape `{ message, request_id, data: Permission }`.
 *
 * @throws {@link NotFoundError} Propagated from the service when no row exists.
 * @throws {@link ConflictError} Propagated from the service when the
 *         resolved `(resource_name, operation)` pair collides with
 *         another existing permission.
 */
export async function updatePermission(
    request: FastifyRequest<{ Params: { id: number }; Body: ApiRequest<UpdatePermission> }>,
    reply: FastifyReply
) {
    const request_id = request.body.request_id ?? crypto.randomUUID();
    const service = new PermissionsService(request.server.db);
    const permission = await service.update(request.params.id, request.body.request_body);
    return reply.send({ message: 'OK', request_id, data: permission });
}

/**
 * Handle `DELETE /permissions/:id`.
 *
 * @param request - Fastify request with the permission id in `params`.
 * @param reply - Fastify reply used to emit the JSON response.
 * @returns The sent reply with shape `{ message: 'Deleted', request_id, data: {} }`.
 *
 * @throws {@link NotFoundError} Propagated from the service when no row exists.
 * @throws {@link ConflictError} Propagated from the service when the
 *         permission is still referenced by `role_permissions`.
 */
export async function deletePermission(
    request: FastifyRequest<{ Params: { id: number } }>,
    reply: FastifyReply
) {
    const request_id = crypto.randomUUID();
    const service = new PermissionsService(request.server.db);
    await service.delete(request.params.id);
    return reply.send({ message: 'Deleted', request_id, data: {} });
}