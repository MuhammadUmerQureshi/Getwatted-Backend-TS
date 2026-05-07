/**
 * Route registration for the drivers module.
 *
 * @remarks
 * Wired into the root application at the `/drivers` prefix from inside
 * the authenticated route scope in {@link ../../main.js | main.ts}.
 * Because the parent scope already attaches the `authenticate`
 * `onRequest` hook, every route here can assume `request.user` is
 * populated with a valid {@link JwtPayload}.
 *
 * The drivers module deliberately exposes no `POST` route; driver
 * rows are inserted by the users-module Keycloak saga.
 *
 * Each route additionally declares its own permission requirement via
 * the {@link requirePermission} `preHandler`, so authorization is
 * co-located with the route definition.
 *
 * @packageDocumentation
 */

import type { FastifyInstance } from 'fastify';
import {
    listDrivers,
    getDriverById,
    updateDriver,
    deleteDriver,
} from './drivers.controller.js';
import {
    getDriversSchema,
    getDriverSchema,
    putDriverSchema,
    deleteDriverSchema,
} from './drivers.schema.js';
import { requirePermission } from '../../plugins/auth.plugin.js';

/**
 * Register the drivers routes on a Fastify instance.
 *
 * @param fastify - The Fastify instance (or encapsulated scope) these
 * routes attach to. `main.ts` passes a scope prefixed with `/drivers`,
 * so the URLs declared below are reachable as `/drivers/...`.
 *
 * @remarks
 * Endpoint summary:
 *
 * | Method   | Path     | Permission       | Handler              | Schema                  |
 * | -------- | -------- | ---------------- | -------------------- | ----------------------- |
 * | `GET`    | `/`      | `driver:read`    | {@link listDrivers}  | {@link getDriversSchema}|
 * | `GET`    | `/:id`   | `driver:read`    | {@link getDriverById}| {@link getDriverSchema} |
 * | `PUT`    | `/:id`   | `driver:update`  | {@link updateDriver} | {@link putDriverSchema} |
 * | `DELETE` | `/:id`   | `driver:delete`  | {@link deleteDriver} | {@link deleteDriverSchema}|
 *
 * @example
 * ```ts
 * await app.register(driversRoutes, { prefix: '/drivers' });
 * ```
 */
export async function driversRoutes(fastify: FastifyInstance) {
    fastify.route({
        method: 'GET',
        url: '/',
        schema: getDriversSchema,
        preHandler: [requirePermission('driver:read')],
        handler: listDrivers,
    });

    fastify.route({
        method: 'GET',
        url: '/:id',
        schema: getDriverSchema,
        preHandler: [requirePermission('driver:read')],
        handler: getDriverById,
    });

    fastify.route({
        method: 'PUT',
        url: '/:id',
        schema: putDriverSchema,
        preHandler: [requirePermission('driver:update')],
        handler: updateDriver,
    });

    fastify.route({
        method: 'DELETE',
        url: '/:id',
        schema: deleteDriverSchema,
        preHandler: [requirePermission('driver:delete')],
        handler: deleteDriver,
    });
}
