/**
 * Route registration for the role-permissions module.
 *
 * @remarks
 * Wired into the root application at the `/role-permissions` prefix
 * from inside the authenticated route scope in
 * {@link ../../main.js | main.ts}. Because the parent scope already
 * attaches the `authenticate` `onRequest` hook, every route here can
 * assume `request.user` is populated with a valid {@link JwtPayload}.
 *
 * Role-permissions are a **system-level** resource — every route is
 * gated by {@link requireRole} `super_admin` rather than per-resource
 * {@link requirePermission} grants. This is intentional: editing the
 * mapping between user roles and permissions changes who can do what
 * across the entire system, and only super-admins should be able to
 * change it.
 *
 * The module deliberately exposes no `PUT` route: a grant is either
 * present (`POST`) or absent (`DELETE`). Repointing an existing grant
 * is modelled as a delete followed by a create rather than an in-place
 * mutation.
 *
 * @packageDocumentation
 */

import type { FastifyInstance } from 'fastify';
import {
    listRolePermissions,
    getRolePermissionById,
    createRolePermission,
    deleteRolePermission,
} from './role-permissions.controller.js';
import {
    getRolePermissionsSchema,
    getRolePermissionSchema,
    postRolePermissionSchema,
    deleteRolePermissionSchema,
} from './role-permissions.schema.js';
import { requireRole } from '../../plugins/auth.plugin.js';

/**
 * Register the role-permissions routes on a Fastify instance.
 *
 * @param fastify - The Fastify instance (or encapsulated scope) these
 * routes attach to. `main.ts` passes a scope prefixed with
 * `/role-permissions`, so the URLs declared below are reachable as
 * `/role-permissions/...`.
 *
 * @remarks
 * Endpoint summary:
 *
 * | Method   | Path     | Role guard    | Handler                       | Schema                            |
 * | -------- | -------- | ------------- | ----------------------------- | --------------------------------- |
 * | `GET`    | `/`      | `super_admin` | {@link listRolePermissions}   | {@link getRolePermissionsSchema}  |
 * | `GET`    | `/:id`   | `super_admin` | {@link getRolePermissionById} | {@link getRolePermissionSchema}   |
 * | `POST`   | `/`      | `super_admin` | {@link createRolePermission}  | {@link postRolePermissionSchema}  |
 * | `DELETE` | `/:id`   | `super_admin` | {@link deleteRolePermission}  | {@link deleteRolePermissionSchema}|
 *
 * @example
 * ```ts
 * await app.register(rolePermissionsRoutes, { prefix: '/role-permissions' });
 * ```
 */
export async function rolePermissionsRoutes(fastify: FastifyInstance) {
    fastify.route({
        method: 'GET',
        url: '/',
        schema: getRolePermissionsSchema,
        preHandler: [requireRole('super_admin')],
        handler: listRolePermissions,
    });

    fastify.route({
        method: 'GET',
        url: '/:id',
        schema: getRolePermissionSchema,
        preHandler: [requireRole('super_admin')],
        handler: getRolePermissionById,
    });

    fastify.route({
        method: 'POST',
        url: '/',
        schema: postRolePermissionSchema,
        preHandler: [requireRole('super_admin')],
        handler: createRolePermission,
    });

    fastify.route({
        method: 'DELETE',
        url: '/:id',
        schema: deleteRolePermissionSchema,
        preHandler: [requireRole('super_admin')],
        handler: deleteRolePermission,
    });
}