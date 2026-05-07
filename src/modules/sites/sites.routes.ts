/**
 * Route registration for the sites module.
 *
 * @remarks
 * Wired into the root application at the `/sites` prefix from inside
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
    listSites,
    getSiteById,
    createSite,
    updateSite,
    deleteSite,
} from './sites.controller.js';
import {
    getSitesSchema,
    getSiteSchema,
    postSiteSchema,
    putSiteSchema,
    deleteSiteSchema,
} from './sites.schema.js';
import { requirePermission } from '../../plugins/auth.plugin.js';

/**
 * Register the sites routes on a Fastify instance.
 *
 * @param fastify - The Fastify instance (or encapsulated scope) these
 * routes attach to. `main.ts` passes a scope prefixed with `/sites`,
 * so the URLs declared below are reachable as `/sites/...`.
 *
 * @remarks
 * Endpoint summary:
 *
 * | Method   | Path     | Permission     | Handler              | Schema                  |
 * | -------- | -------- | -------------- | -------------------- | ----------------------- |
 * | `GET`    | `/`      | `site:read`    | {@link listSites}    | {@link getSitesSchema}  |
 * | `GET`    | `/:id`   | `site:read`    | {@link getSiteById}  | {@link getSiteSchema}   |
 * | `POST`   | `/`      | `site:create`  | {@link createSite}   | {@link postSiteSchema}  |
 * | `PUT`    | `/:id`   | `site:update`  | {@link updateSite}   | {@link putSiteSchema}   |
 * | `DELETE` | `/:id`   | `site:delete`  | {@link deleteSite}   | {@link deleteSiteSchema}|
 *
 * @example
 * ```ts
 * await app.register(sitesRoutes, { prefix: '/sites' });
 * ```
 */
export async function sitesRoutes(fastify: FastifyInstance) {
    fastify.route({
        method: 'GET',
        url: '/',
        schema: getSitesSchema,
        preHandler: [requirePermission('site:read')],
        handler: listSites,
    });

    fastify.route({
        method: 'GET',
        url: '/:id',
        schema: getSiteSchema,
        preHandler: [requirePermission('site:read')],
        handler: getSiteById,
    });

    fastify.route({
        method: 'POST',
        url: '/',
        schema: postSiteSchema,
        preHandler: [requirePermission('site:create')],
        handler: createSite,
    });

    fastify.route({
        method: 'PUT',
        url: '/:id',
        schema: putSiteSchema,
        preHandler: [requirePermission('site:update')],
        handler: updateSite,
    });

    fastify.route({
        method: 'DELETE',
        url: '/:id',
        schema: deleteSiteSchema,
        preHandler: [requirePermission('site:delete')],
        handler: deleteSite,
    });
}
