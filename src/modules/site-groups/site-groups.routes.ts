/**
 * Route registration for the site-groups module.
 *
 * @remarks
 * Wired into the root application at the `/site-groups` prefix from
 * inside the authenticated route scope in
 * {@link ../../main.js | main.ts}. Because the parent scope already
 * attaches the `authenticate` `onRequest` hook, every route here can
 * assume `request.user` is populated with a valid `JwtPayload`.
 *
 * Site groups are tenant-scoped — each group belongs to a single
 * company. Routes are gated by per-resource {@link requirePermission}
 * grants, and the service layer additionally:
 *
 * 1. Calls `enforceScope` so a non-super-admin cannot reach across
 *    tenants even with the right permission grant.
 * 2. Filters reads for `manager`-role callers down to the groups they
 *    are explicitly assigned to via `sites_group_managers`, instead of
 *    every group in their tenant.
 *
 * @packageDocumentation
 */

import type { FastifyInstance } from 'fastify';
import {
    listSiteGroups,
    getSiteGroupById,
    createSiteGroup,
    updateSiteGroup,
    deleteSiteGroup,
} from './site-groups.controller.js';
import {
    getSiteGroupsSchema,
    getSiteGroupSchema,
    postSiteGroupSchema,
    putSiteGroupSchema,
    deleteSiteGroupSchema,
} from './site-groups.schema.js';
import { requirePermission } from '../../plugins/auth.plugin.js';

/**
 * Register the site-groups routes on a Fastify instance.
 *
 * @param fastify - The Fastify instance (or encapsulated scope) these
 * routes attach to. `main.ts` passes a scope prefixed with
 * `/site-groups`, so the URLs declared below are reachable as
 * `/site-groups/...`.
 *
 * @remarks
 * Endpoint summary:
 *
 * | Method   | Path     | Permission           | Handler                  | Schema                       |
 * | -------- | -------- | -------------------- | ------------------------ | ---------------------------- |
 * | `GET`    | `/`      | `site_group:read`    | {@link listSiteGroups}   | {@link getSiteGroupsSchema}  |
 * | `GET`    | `/:id`   | `site_group:read`    | {@link getSiteGroupById} | {@link getSiteGroupSchema}   |
 * | `POST`   | `/`      | `site_group:create`  | {@link createSiteGroup}  | {@link postSiteGroupSchema}  |
 * | `PUT`    | `/:id`   | `site_group:update`  | {@link updateSiteGroup}  | {@link putSiteGroupSchema}   |
 * | `DELETE` | `/:id`   | `site_group:delete`  | {@link deleteSiteGroup}  | {@link deleteSiteGroupSchema}|
 */
export async function siteGroupsRoutes(fastify: FastifyInstance) {
    fastify.route({
        method: 'GET',
        url: '/',
        schema: getSiteGroupsSchema,
        preHandler: [requirePermission('site_group:read')],
        handler: listSiteGroups,
    });

    fastify.route({
        method: 'GET',
        url: '/:id',
        schema: getSiteGroupSchema,
        preHandler: [requirePermission('site_group:read')],
        handler: getSiteGroupById,
    });

    fastify.route({
        method: 'POST',
        url: '/',
        schema: postSiteGroupSchema,
        preHandler: [requirePermission('site_group:create')],
        handler: createSiteGroup,
    });

    fastify.route({
        method: 'PUT',
        url: '/:id',
        schema: putSiteGroupSchema,
        preHandler: [requirePermission('site_group:update')],
        handler: updateSiteGroup,
    });

    fastify.route({
        method: 'DELETE',
        url: '/:id',
        schema: deleteSiteGroupSchema,
        preHandler: [requirePermission('site_group:delete')],
        handler: deleteSiteGroup,
    });
}
