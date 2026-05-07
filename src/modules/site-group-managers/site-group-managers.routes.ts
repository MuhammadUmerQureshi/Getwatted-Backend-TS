/**
 * Route registration for the site-group-managers module.
 *
 * @remarks
 * Wired into the root application at the `/site-group-managers` prefix
 * from inside the authenticated route scope in
 * {@link ../../main.js | main.ts}. Because the parent scope already
 * attaches the `authenticate` `onRequest` hook, every route here can
 * assume `request.user` is populated with a valid {@link JwtPayload}.
 *
 * Each route additionally declares its own permission requirement via
 * the {@link requirePermission} `preHandler`, so authorization is
 * co-located with the route definition.
 *
 * @packageDocumentation
 */

import type { FastifyInstance } from 'fastify';
import {
    listSiteGroupManagers,
    getSiteGroupManagerById,
    createSiteGroupManager,
    updateSiteGroupManager,
    deleteSiteGroupManager,
} from './site-group-managers.controller.js';
import {
    getSiteGroupManagersSchema,
    getSiteGroupManagerSchema,
    postSiteGroupManagerSchema,
    putSiteGroupManagerSchema,
    deleteSiteGroupManagerSchema,
} from './site-group-managers.schema.js';
import { requirePermission } from '../../plugins/auth.plugin.js';

/**
 * Register the site-group-managers routes on a Fastify instance.
 *
 * @param fastify - The Fastify instance (or encapsulated scope) these
 * routes attach to. `main.ts` passes a scope prefixed with
 * `/site-group-managers`, so the URLs declared below are reachable as
 * `/site-group-managers/...`.
 *
 * @remarks
 * Endpoint summary:
 *
 * | Method   | Path     | Permission                       | Handler                          | Schema                              |
 * | -------- | -------- | -------------------------------- | -------------------------------- | ----------------------------------- |
 * | `GET`    | `/`      | `site_group_manager:read`        | {@link listSiteGroupManagers}    | {@link getSiteGroupManagersSchema}  |
 * | `GET`    | `/:id`   | `site_group_manager:read`        | {@link getSiteGroupManagerById}  | {@link getSiteGroupManagerSchema}   |
 * | `POST`   | `/`      | `site_group_manager:create`      | {@link createSiteGroupManager}   | {@link postSiteGroupManagerSchema}  |
 * | `PUT`    | `/:id`   | `site_group_manager:update`      | {@link updateSiteGroupManager}   | {@link putSiteGroupManagerSchema}   |
 * | `DELETE` | `/:id`   | `site_group_manager:delete`      | {@link deleteSiteGroupManager}   | {@link deleteSiteGroupManagerSchema}|
 *
 * @example
 * ```ts
 * await app.register(siteGroupManagersRoutes, { prefix: '/site-group-managers' });
 * ```
 */
export async function siteGroupManagersRoutes(fastify: FastifyInstance) {
    fastify.route({
        method: 'GET',
        url: '/',
        schema: getSiteGroupManagersSchema,
        preHandler: [requirePermission('site_group_manager:read')],
        handler: listSiteGroupManagers,
    });

    fastify.route({
        method: 'GET',
        url: '/:id',
        schema: getSiteGroupManagerSchema,
        preHandler: [requirePermission('site_group_manager:read')],
        handler: getSiteGroupManagerById,
    });

    fastify.route({
        method: 'POST',
        url: '/',
        schema: postSiteGroupManagerSchema,
        preHandler: [requirePermission('site_group_manager:create')],
        handler: createSiteGroupManager,
    });

    fastify.route({
        method: 'PUT',
        url: '/:id',
        schema: putSiteGroupManagerSchema,
        preHandler: [requirePermission('site_group_manager:update')],
        handler: updateSiteGroupManager,
    });

    fastify.route({
        method: 'DELETE',
        url: '/:id',
        schema: deleteSiteGroupManagerSchema,
        preHandler: [requirePermission('site_group_manager:delete')],
        handler: deleteSiteGroupManager,
    });
}
