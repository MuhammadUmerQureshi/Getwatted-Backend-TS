/**
 * HTTP controllers for the user-roles module.
 *
 * @remarks
 * Controllers are the thin glue between Fastify and the service layer:
 * they parse the validated request, delegate business logic to
 * {@link ../user-roles.service.js | UserRolesService}, and shape the
 * outgoing response envelope. No I/O, validation, or domain logic
 * belongs here.
 *
 * Each handler instantiates a fresh {@link UserRolesService} per
 * request using `request.server.db`, and either reuses the
 * client-supplied `request_id` (for POST/PUT) or generates a fresh one
 * for cross-log correlation.
 *
 * @packageDocumentation
 */

import type { FastifyRequest, FastifyReply } from 'fastify';
import { UserRolesService } from './user-roles.service.js';
import type { ApiRequest } from '../../types/api.types.js';
import type { CreateUserRole, UpdateUserRole } from './user-roles.types.js';

/**
 * Handle `GET /user-roles`.
 *
 * @param request - Fastify request. The route is gated by the
 *                  `super_admin` role at the `preHandler` layer.
 * @param reply - Fastify reply used to emit the JSON response.
 * @returns The sent reply with shape `{ message, request_id, data: UserRole[] }`.
 */
export async function listUserRoles(request: FastifyRequest, reply: FastifyReply) {
    const request_id = crypto.randomUUID();
    const service = new UserRolesService(request.server.db);
    const roles = await service.getAll();
    return reply.send({ message: 'OK', request_id, data: roles });
}

/**
 * Handle `GET /user-roles/:id`.
 *
 * @param request - Fastify request. `request.params.id` is coerced to
 *                  `number` by the schema's `idParam`.
 * @param reply - Fastify reply used to emit the JSON response.
 * @returns The sent reply with shape `{ message, request_id, data: UserRole }`.
 *
 * @throws {@link NotFoundError} Propagated from the service when no row exists.
 */
export async function getUserRoleById(
    request: FastifyRequest<{ Params: { id: number } }>,
    reply: FastifyReply
) {
    const request_id = crypto.randomUUID();
    const service = new UserRolesService(request.server.db);
    const role = await service.getById(request.params.id);
    return reply.send({ message: 'OK', request_id, data: role });
}

/**
 * Handle `POST /user-roles`.
 *
 * @param request - Fastify request whose body is the standard
 *                  {@link ApiRequest} envelope wrapping a
 *                  {@link CreateUserRole}.
 * @param reply - Fastify reply used to emit the JSON response.
 * @returns The sent reply with status `201` and shape
 *          `{ message: 'Created', request_id, data: UserRole }`.
 *
 * @throws {@link ConflictError} Propagated from the service when a
 *         role with the same `user_role_name` already exists.
 */
export async function createUserRole(
    request: FastifyRequest<{ Body: ApiRequest<CreateUserRole> }>,
    reply: FastifyReply
) {
    const request_id = request.body.request_id ?? crypto.randomUUID();
    const service = new UserRolesService(request.server.db);
    const role = await service.create(request.body.request_body);
    return reply.status(201).send({ message: 'Created', request_id, data: role });
}

/**
 * Handle `PUT /user-roles/:id`.
 *
 * @param request - Fastify request with the role id in `params` and
 *                  the partial update payload nested under
 *                  `body.request_body`.
 * @param reply - Fastify reply used to emit the JSON response.
 * @returns The sent reply with shape `{ message, request_id, data: UserRole }`.
 *
 * @throws {@link NotFoundError} Propagated from the service when no row exists.
 * @throws {@link ConflictError} Propagated from the service when
 *         renaming the role collides with another existing
 *         `user_role_name`.
 */
export async function updateUserRole(
    request: FastifyRequest<{ Params: { id: number }; Body: ApiRequest<UpdateUserRole> }>,
    reply: FastifyReply
) {
    const request_id = request.body.request_id ?? crypto.randomUUID();
    const service = new UserRolesService(request.server.db);
    const role = await service.update(request.params.id, request.body.request_body);
    return reply.send({ message: 'OK', request_id, data: role });
}

/**
 * Handle `DELETE /user-roles/:id`.
 *
 * @param request - Fastify request with the role id in `params`.
 * @param reply - Fastify reply used to emit the JSON response.
 * @returns The sent reply with shape `{ message: 'Deleted', request_id, data: {} }`.
 *
 * @throws {@link NotFoundError} Propagated from the service when no row exists.
 * @throws {@link ConflictError} Propagated from the service when the
 *         role is still referenced by `users` or `role_permissions`.
 */
export async function deleteUserRole(
    request: FastifyRequest<{ Params: { id: number } }>,
    reply: FastifyReply
) {
    const request_id = crypto.randomUUID();
    const service = new UserRolesService(request.server.db);
    await service.delete(request.params.id);
    return reply.send({ message: 'Deleted', request_id, data: {} });
}