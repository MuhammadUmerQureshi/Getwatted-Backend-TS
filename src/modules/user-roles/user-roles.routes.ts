/**
 * Route registration for the user-roles module.
 *
 * @remarks
 * Wired into the root application at the `/user-roles` prefix from
 * inside the authenticated route scope in
 * {@link ../../main.js | main.ts}. Because the parent scope already
 * attaches the `authenticate` `onRequest` hook, every route here can
 * assume `request.user` is populated with a valid {@link JwtPayload}.
 *
 * User roles are a **system-level** resource — every route is gated
 * by {@link requireRole} `super_admin` rather than per-resource
 * {@link requirePermission} grants. Roles are referenced by every
 * user record, so non-super-admins must not be able to mutate the
 * catalogue.
 *
 * @packageDocumentation
 */

import type { FastifyInstance } from 'fastify';
import {
    listUserRoles,
    getUserRoleById,
    createUserRole,
    updateUserRole,
    deleteUserRole,
} from './user-roles.controller.js';
import {
    getUserRolesSchema,
    getUserRoleSchema,
    postUserRoleSchema,
    putUserRoleSchema,
    deleteUserRoleSchema,
} from './user-roles.schema.js';
import { requireRole } from '../../plugins/auth.plugin.js';

/**
 * Register the user-roles routes on a Fastify instance.
 *
 * @param fastify - The Fastify instance (or encapsulated scope) these
 * routes attach to. `main.ts` passes a scope prefixed with
 * `/user-roles`, so the URLs declared below are reachable as
 * `/user-roles/...`.
 *
 * @remarks
 * Endpoint summary:
 *
 * | Method   | Path     | Role guard    | Handler                | Schema                     |
 * | -------- | -------- | ------------- | ---------------------- | -------------------------- |
 * | `GET`    | `/`      | `super_admin` | {@link listUserRoles}  | {@link getUserRolesSchema} |
 * | `GET`    | `/:id`   | `super_admin` | {@link getUserRoleById}| {@link getUserRoleSchema}  |
 * | `POST`   | `/`      | `super_admin` | {@link createUserRole} | {@link postUserRoleSchema} |
 * | `PUT`    | `/:id`   | `super_admin` | {@link updateUserRole} | {@link putUserRoleSchema}  |
 * | `DELETE` | `/:id`   | `super_admin` | {@link deleteUserRole} | {@link deleteUserRoleSchema}|
 *
 * @example
 * ```ts
 * await app.register(userRolesRoutes, { prefix: '/user-roles' });
 * ```
 */
export async function userRolesRoutes(fastify: FastifyInstance) {
    fastify.route({
        method: 'GET',
        url: '/',
        schema: getUserRolesSchema,
        preHandler: [requireRole('super_admin')],
        handler: listUserRoles,
    });

    fastify.route({
        method: 'GET',
        url: '/:id',
        schema: getUserRoleSchema,
        preHandler: [requireRole('super_admin')],
        handler: getUserRoleById,
    });

    fastify.route({
        method: 'POST',
        url: '/',
        schema: postUserRoleSchema,
        preHandler: [requireRole('super_admin')],
        handler: createUserRole,
    });

    fastify.route({
        method: 'PUT',
        url: '/:id',
        schema: putUserRoleSchema,
        preHandler: [requireRole('super_admin')],
        handler: updateUserRole,
    });

    fastify.route({
        method: 'DELETE',
        url: '/:id',
        schema: deleteUserRoleSchema,
        preHandler: [requireRole('super_admin')],
        handler: deleteUserRole,
    });
}