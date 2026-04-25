/**
 * Route registration for the users module.
 *
 * @remarks
 * Wired into the root application at the `/users` prefix from inside
 * the authenticated route scope in {@link ../../main.js | main.ts}.
 * Because the parent scope already attaches the `authenticate`
 * `onRequest` hook, every route here can assume `request.user` is
 * populated with a valid {@link JwtPayload}.
 *
 * Each route additionally declares its own permission requirement via
 * the {@link requirePermission} `preHandler`, so authorization is
 * co-located with the route definition.
 *
 * @packageDocumentation
 */

import type { FastifyInstance } from 'fastify';
import {
    listUsers,
    getUserById,
    createUser,
    updateUser,
    deleteUser,
} from './users.controller.js';
import {
    listUsersSchema,
    getUserByIdSchema,
    createUserSchema,
    updateUserSchema,
    deleteUserSchema,
} from './users.schema.js';
import { requirePermission } from '../../plugins/auth.plugin.js';

/**
 * Register the users routes on a Fastify instance.
 *
 * @param fastify - The Fastify instance (or encapsulated scope) these
 * routes attach to. `main.ts` passes a scope prefixed with `/users`,
 * so the URLs declared below are reachable as `/users/...`.
 *
 * @remarks
 * Endpoint summary:
 *
 * | Method   | Path     | Permission     | Handler              | Schema                  |
 * | -------- | -------- | -------------- | -------------------- | ----------------------- |
 * | `GET`    | `/`      | `user:read`    | {@link listUsers}    | {@link listUsersSchema}     |
 * | `GET`    | `/:id`   | `user:read`    | {@link getUserById}  | {@link getUserByIdSchema}   |
 * | `POST`   | `/`      | `user:create`  | {@link createUser}   | {@link createUserSchema}    |
 * | `PUT`    | `/:id`   | `user:update`  | {@link updateUser}   | {@link updateUserSchema}    |
 * | `DELETE` | `/:id`   | `user:delete`  | {@link deleteUser}   | {@link deleteUserSchema}    |
 *
 * @example
 * ```ts
 * await app.register(usersRoutes, { prefix: '/users' });
 * ```
 */
export async function usersRoutes(fastify: FastifyInstance) {
    fastify.route({
        method: 'GET',
        url: '/',
        schema: listUsersSchema,
        preHandler: [requirePermission('user:read')],
        handler: listUsers,
    });

    fastify.route({
        method: 'GET',
        url: '/:id',
        schema: getUserByIdSchema,
        preHandler: [requirePermission('user:read')],
        handler: getUserById,
    });

    fastify.route({
        method: 'POST',
        url: '/',
        schema: createUserSchema,
        preHandler: [requirePermission('user:create')],
        handler: createUser,
    });

    fastify.route({
        method: 'PUT',
        url: '/:id',
        schema: updateUserSchema,
        preHandler: [requirePermission('user:update')],
        handler: updateUser,
    });

    fastify.route({
        method: 'DELETE',
        url: '/:id',
        schema: deleteUserSchema,
        preHandler: [requirePermission('user:delete')],
        handler: deleteUser,
    });
}