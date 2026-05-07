/**
 * Route registration for the permissions module.
 *
 * @remarks
 * Wired into the root application at the `/permissions` prefix from
 * inside the authenticated route scope in
 * {@link ../../main.js | main.ts}. Because the parent scope already
 * attaches the `authenticate` `onRequest` hook, every route here can
 * assume `request.user` is populated with a valid {@link JwtPayload}.
 *
 * Permissions are a **system-level** resource — every route is gated
 * by {@link requireRole} `super_admin` rather than per-resource
 * {@link requirePermission} grants. This is intentional: permissions
 * themselves are the building blocks of the per-tenant grant system,
 * so non-super-admins must not be able to mutate the catalogue.
 *
 * @packageDocumentation
 */

import type { FastifyInstance } from 'fastify';
import {
    listPermissions,
    getPermissionById,
    createPermission,
    updatePermission,
    deletePermission,
} from './permissions.controller.js';
import {
    getPermissionsSchema,
    getPermissionSchema,
    postPermissionSchema,
    putPermissionSchema,
    deletePermissionSchema,
} from './permissions.schema.js';
import { requireRole } from '../../plugins/auth.plugin.js';

/**
 * Register the permissions routes on a Fastify instance.
 *
 * @param fastify - The Fastify instance (or encapsulated scope) these
 * routes attach to. `main.ts` passes a scope prefixed with
 * `/permissions`, so the URLs declared below are reachable as
 * `/permissions/...`.
 *
 * @remarks
 * Endpoint summary:
 *
 * | Method   | Path     | Role guard    | Handler                  | Schema                       |
 * | -------- | -------- | ------------- | ------------------------ | ---------------------------- |
 * | `GET`    | `/`      | `super_admin` | {@link listPermissions}  | {@link getPermissionsSchema} |
 * | `GET`    | `/:id`   | `super_admin` | {@link getPermissionById}| {@link getPermissionSchema}  |
 * | `POST`   | `/`      | `super_admin` | {@link createPermission} | {@link postPermissionSchema} |
 * | `PUT`    | `/:id`   | `super_admin` | {@link updatePermission} | {@link putPermissionSchema}  |
 * | `DELETE` | `/:id`   | `super_admin` | {@link deletePermission} | {@link deletePermissionSchema} |
 *
 * @example
 * ```ts
 * await app.register(permissionsRoutes, { prefix: '/permissions' });
 * ```
 */
export async function permissionsRoutes(fastify: FastifyInstance) {
    fastify.route({
        method: 'GET',
        url: '/',
        schema: getPermissionsSchema,
        preHandler: [requireRole('super_admin')],
        handler: listPermissions,
    });

    fastify.route({
        method: 'GET',
        url: '/:id',
        schema: getPermissionSchema,
        preHandler: [requireRole('super_admin')],
        handler: getPermissionById,
    });

    fastify.route({
        method: 'POST',
        url: '/',
        schema: postPermissionSchema,
        preHandler: [requireRole('super_admin')],
        handler: createPermission,
    });

    fastify.route({
        method: 'PUT',
        url: '/:id',
        schema: putPermissionSchema,
        preHandler: [requireRole('super_admin')],
        handler: updatePermission,
    });

    fastify.route({
        method: 'DELETE',
        url: '/:id',
        schema: deletePermissionSchema,
        preHandler: [requireRole('super_admin')],
        handler: deletePermission,
    });
}