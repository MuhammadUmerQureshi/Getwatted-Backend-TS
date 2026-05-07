/**
 * HTTP controllers for the role-permissions module.
 *
 * @remarks
 * Controllers are the thin glue between Fastify and the service layer:
 * they parse the validated request, delegate business logic to
 * {@link ../role-permissions.service.js | RolePermissionsService}, and
 * shape the outgoing response envelope. No I/O, validation, or domain
 * logic belongs here.
 *
 * Each handler instantiates a fresh {@link RolePermissionsService} per
 * request using `request.server.db`, and either reuses the
 * client-supplied `request_id` (for POST) or generates a fresh one for
 * cross-log correlation.
 *
 * @packageDocumentation
 */

import type { FastifyRequest, FastifyReply } from 'fastify';
import { RolePermissionsService } from './role-permissions.service.js';
import type { ApiRequest } from '../../types/api.types.js';
import type { CreateRolePermission } from './role-permissions.types.js';

/**
 * Handle `GET /role-permissions`.
 *
 * @param request - Fastify request. The route is gated by the
 *                  `super_admin` role at the `preHandler` layer.
 * @param reply - Fastify reply used to emit the JSON response.
 * @returns The sent reply with shape `{ message, request_id, data: RolePermission[] }`.
 */
export async function listRolePermissions(request: FastifyRequest, reply: FastifyReply) {
    const request_id = crypto.randomUUID();
    const service = new RolePermissionsService(request.server.db);
    const rolePermissions = await service.getAll();
    return reply.send({ message: 'OK', request_id, data: rolePermissions });
}

/**
 * Handle `GET /role-permissions/:id`.
 *
 * @param request - Fastify request. `request.params.id` is coerced to
 *                  `number` by the schema's `idParam`.
 * @param reply - Fastify reply used to emit the JSON response.
 * @returns The sent reply with shape `{ message, request_id, data: RolePermission }`.
 *
 * @throws {@link NotFoundError} Propagated from the service when no row exists.
 */
export async function getRolePermissionById(
    request: FastifyRequest<{ Params: { id: number } }>,
    reply: FastifyReply
) {
    const request_id = crypto.randomUUID();
    const service = new RolePermissionsService(request.server.db);
    const rolePermission = await service.getById(request.params.id);
    return reply.send({ message: 'OK', request_id, data: rolePermission });
}

/**
 * Handle `POST /role-permissions`.
 *
 * @param request - Fastify request whose body is the standard
 *                  {@link ApiRequest} envelope wrapping a
 *                  {@link CreateRolePermission}.
 * @param reply - Fastify reply used to emit the JSON response.
 * @returns The sent reply with status `201` and shape
 *          `{ message: 'Created', request_id, data: RolePermission }`.
 *
 * @throws {@link ConflictError} Propagated from the service when a
 *         grant for the same `(user_role_id, permission_id)` pair
 *         already exists.
 * @throws {@link NotFoundError} Propagated from the service when
 *         `user_role_id` or `permission_id` doesn't reference an
 *         existing row.
 */
export async function createRolePermission(
    request: FastifyRequest<{ Body: ApiRequest<CreateRolePermission> }>,
    reply: FastifyReply
) {
    const request_id = request.body.request_id ?? crypto.randomUUID();
    const service = new RolePermissionsService(request.server.db);
    const rolePermission = await service.create(request.body.request_body);
    return reply.status(201).send({ message: 'Created', request_id, data: rolePermission });
}

/**
 * Handle `DELETE /role-permissions/:id`.
 *
 * @param request - Fastify request with the role-permission id in `params`.
 * @param reply - Fastify reply used to emit the JSON response.
 * @returns The sent reply with shape `{ message: 'Deleted', request_id, data: {} }`.
 *
 * @throws {@link NotFoundError} Propagated from the service when no row exists.
 */
export async function deleteRolePermission(
    request: FastifyRequest<{ Params: { id: number } }>,
    reply: FastifyReply
) {
    const request_id = crypto.randomUUID();
    const service = new RolePermissionsService(request.server.db);
    await service.delete(request.params.id);
    return reply.send({ message: 'Deleted', request_id, data: {} });
}