/**
 * Route registration for the drivers-groups module.
 *
 * @remarks
 * Wired into the root application at the `/drivers-groups` prefix from
 * inside the authenticated route scope in
 * {@link ../../main.js | main.ts}. Each route declares its own
 * permission requirement via the {@link requirePermission}
 * `preHandler`, so authorization is co-located with the route
 * definition.
 *
 * @packageDocumentation
 */

import type { FastifyInstance } from 'fastify';
import {
    listDriverGroups,
    getDriverGroupById,
    createDriverGroup,
    updateDriverGroup,
    deleteDriverGroup,
} from './drivers-groups.controller.js';
import {
    getDriverGroupsSchema,
    getDriverGroupSchema,
    postDriverGroupSchema,
    putDriverGroupSchema,
    deleteDriverGroupSchema,
} from './drivers-groups.schema.js';
import { requirePermission } from '../../plugins/auth.plugin.js';

/**
 * Register the drivers-groups routes on a Fastify instance.
 *
 * @remarks
 * Endpoint summary:
 *
 * | Method   | Path     | Permission              | Handler                    | Schema                      |
 * | -------- | -------- | ----------------------- | -------------------------- | --------------------------- |
 * | `GET`    | `/`      | `driver_group:read`     | {@link listDriverGroups}   | {@link getDriverGroupsSchema}|
 * | `GET`    | `/:id`   | `driver_group:read`     | {@link getDriverGroupById} | {@link getDriverGroupSchema} |
 * | `POST`   | `/`      | `driver_group:create`   | {@link createDriverGroup}  | {@link postDriverGroupSchema}|
 * | `PUT`    | `/:id`   | `driver_group:update`   | {@link updateDriverGroup}  | {@link putDriverGroupSchema} |
 * | `DELETE` | `/:id`   | `driver_group:delete`   | {@link deleteDriverGroup}  | {@link deleteDriverGroupSchema}|
 */
export async function driverGroupsRoutes(fastify: FastifyInstance) {
    fastify.route({
        method: 'GET',
        url: '/',
        schema: getDriverGroupsSchema,
        preHandler: [requirePermission('driver_group:read')],
        handler: listDriverGroups,
    });

    fastify.route({
        method: 'GET',
        url: '/:id',
        schema: getDriverGroupSchema,
        preHandler: [requirePermission('driver_group:read')],
        handler: getDriverGroupById,
    });

    fastify.route({
        method: 'POST',
        url: '/',
        schema: postDriverGroupSchema,
        preHandler: [requirePermission('driver_group:create')],
        handler: createDriverGroup,
    });

    fastify.route({
        method: 'PUT',
        url: '/:id',
        schema: putDriverGroupSchema,
        preHandler: [requirePermission('driver_group:update')],
        handler: updateDriverGroup,
    });

    fastify.route({
        method: 'DELETE',
        url: '/:id',
        schema: deleteDriverGroupSchema,
        preHandler: [requirePermission('driver_group:delete')],
        handler: deleteDriverGroup,
    });
}
