/**
 * HTTP controllers for the users module.
 *
 * @remarks
 * Controllers are the thin glue between Fastify and the service layer:
 * they parse the validated request, delegate business logic to
 * {@link ../users.service.js | UsersService}, and shape the outgoing
 * response envelope. No I/O, validation, or domain logic belongs here.
 *
 * The `id` URL parameter is a Keycloak UUID (string), not an
 * auto-incremented integer, so handler types use `Params: { id: string }`.
 *
 * @packageDocumentation
 */

import type { FastifyRequest, FastifyReply } from 'fastify';
import { UsersService } from './users.service.js';
import type { ApiRequest } from '../../types/api.types.js';
import type { CreateUser, UpdateUser } from './users.types.js';

/**
 * Handle `GET /users`.
 *
 * @param request - Fastify request. The authenticated user is read from
 *                  `request.user`, populated by the global authenticate hook.
 * @param reply - Fastify reply used to emit the JSON response.
 * @returns The sent reply with shape `{ message, request_id, data: User[] }`.
 *
 * @remarks
 * Tenant scoping is applied inside
 * {@link ../users.service.js | UsersService.getAll}: `super_admin` sees
 * all users; everyone else sees only users in their own company.
 */
export async function listUsers(request: FastifyRequest, reply: FastifyReply) {
    const request_id = crypto.randomUUID();
    const service = new UsersService(request.server.db);
    const users = await service.getAll(request.user);
    return reply.send({ message: 'OK', request_id, data: users });
}

/**
 * Handle `GET /users/:id`.
 *
 * @param request - Fastify request. `request.params.id` is a UUID string.
 * @param reply - Fastify reply used to emit the JSON response.
 * @returns The sent reply with shape `{ message, request_id, data: User }`.
 *
 * @throws {@link NotFoundError} Propagated from the service when no row exists.
 * @throws {@link ForbiddenError} Propagated from the service when the
 *         caller is scoped to a different tenant.
 */
export async function getUserById(
    request: FastifyRequest<{ Params: { id: string } }>,
    reply: FastifyReply
) {
    const request_id = crypto.randomUUID();
    const service = new UsersService(request.server.db);
    const user = await service.getById(request.params.id, request.user);
    return reply.send({ message: 'OK', request_id, data: user });
}

/**
 * Handle `POST /users`.
 *
 * @param request - Fastify request whose body is the standard
 *                  {@link ApiRequest} envelope wrapping a
 *                  {@link CreateUser}. Schema validation has already
 *                  enforced required fields, email format, and password
 *                  length.
 * @param reply - Fastify reply used to emit the JSON response.
 * @returns The sent reply with status `201` and shape
 *          `{ message: 'Created', request_id, data: User }`.
 *
 * @throws {@link NotFoundError} Propagated when the role id does not exist.
 * @throws {@link ForbiddenError} Propagated for the `super_admin` role
 *         or cross-tenant create.
 * @throws {@link ConflictError} Propagated when the email is taken.
 */
export async function createUser(
    request: FastifyRequest<{ Body: ApiRequest<CreateUser> }>,
    reply: FastifyReply
) {
    const request_id = request.body.request_id ?? crypto.randomUUID();
    const service = new UsersService(request.server.db);
    const user = await service.create(request.body.request_body, request.user);
    return reply.status(201).send({ message: 'Created', request_id, data: user });
}

/**
 * Handle `PUT /users/:id`.
 *
 * @param request - Fastify request with the user id in `params` and the
 *                  partial update payload nested under `body.request_body`.
 * @param reply - Fastify reply used to emit the JSON response.
 * @returns The sent reply with shape `{ message, request_id, data: User }`.
 *
 * @throws {@link NotFoundError} Propagated when the user (or referenced role) does not exist.
 * @throws {@link ForbiddenError} Propagated for cross-tenant updates.
 * @throws {@link ConflictError} Propagated when a new email is taken.
 */
export async function updateUser(
    request: FastifyRequest<{ Params: { id: string }; Body: ApiRequest<UpdateUser> }>,
    reply: FastifyReply
) {
    const request_id = request.body.request_id ?? crypto.randomUUID();
    const service = new UsersService(request.server.db);
    const user = await service.update(request.params.id, request.body.request_body, request.user);
    return reply.send({ message: 'OK', request_id, data: user });
}

/**
 * Handle `DELETE /users/:id`.
 *
 * @param request - Fastify request with the user id in `params`.
 * @param reply - Fastify reply used to emit the JSON response.
 * @returns The sent reply with shape `{ message: 'Deleted', request_id, data: {} }`.
 *
 * @throws {@link NotFoundError} Propagated when no Postgres row matched.
 * @throws {@link ForbiddenError} Propagated for cross-tenant deletes.
 */
export async function deleteUser(
    request: FastifyRequest<{ Params: { id: string } }>,
    reply: FastifyReply
) {
    const request_id = crypto.randomUUID();
    const service = new UsersService(request.server.db);
    await service.delete(request.params.id, request.user);
    return reply.send({ message: 'Deleted', request_id, data: {} });
}