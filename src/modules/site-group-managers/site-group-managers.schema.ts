/**
 * JSON Schema definitions for the site-group-managers module.
 *
 * @remarks
 * These schemas power two distinct layers at once:
 *
 * - **Runtime validation** — Fastify compiles them with Ajv and rejects
 *   malformed requests before the handler runs.
 * - **OpenAPI documentation** — `@fastify/swagger` lifts them straight
 *   into the spec served at `/docs`.
 *
 * Field shapes here must stay in lock-step with the TypeScript types in
 * {@link ../site-group-managers.types.js | site-group-managers.types.ts};
 * drift between the two causes silent 500s when the service returns
 * data that fails response validation.
 *
 * Every schema is tagged `Site Group Managers` so Swagger UI groups
 * them together, and every schema declares `bearerAuth` so the spec
 * advertises that the endpoints require an authenticated request.
 *
 * @packageDocumentation
 */

import { responseEnvelope, requestEnvelope } from '../../schemas/common.schema.js';

/**
 * JSON Schema mirror of {@link SiteGroupManager}.
 *
 * @remarks
 * Used as the `data` payload inside the standard API response envelope
 * produced by {@link responseEnvelope}. Manager name/email fields are
 * nullable to match the underlying `users` columns.
 */
const siteGroupManagerSchema = {
    type: 'object',
    properties: {
        sites_group_manager_id: { type: 'integer' },
        site_group_id: { type: 'integer' },
        manager_user_id: { type: 'string' },
        assigned_at: { type: 'string' },
        sites_group_manager_is_active: { type: 'boolean' },
        updated_at: { type: 'string' },
        sites_group_name: { type: 'string' },
        sites_group_company_id: { type: 'integer' },
        company_name: { type: 'string' },
        manager_first_name: { type: 'string', nullable: true },
        manager_last_name: { type: 'string', nullable: true },
        manager_email: { type: 'string', nullable: true },
    },
};

/**
 * Schema for the `:id` URL parameter shared by single-resource routes.
 *
 * @remarks
 * Fastify will coerce the string from the URL into an integer here, so
 * downstream handlers receive a real `number` rather than a string.
 */
const siteGroupManagerParamSchema = {
    type: 'object',
    required: ['id'],
    properties: { id: { type: 'integer' } },
};

/**
 * Bearer-token security requirement applied to every route in the module.
 */
const security = [{ bearerAuth: [] }];

/**
 * Fastify route schema for `GET /site-group-managers`.
 *
 * @remarks
 * Returns an array of {@link SiteGroupManager}; the service filters
 * the array by role: super-admins see every assignment, managers see
 * their own active assignments, everyone else sees their tenant's
 * assignments.
 */
export const getSiteGroupManagersSchema = {
    tags: ['Site Group Managers'],
    security,
    response: {
        200: responseEnvelope({ type: 'array', items: siteGroupManagerSchema }),
    },
};

/**
 * Fastify route schema for `GET /site-group-managers/:id`.
 */
export const getSiteGroupManagerSchema = {
    tags: ['Site Group Managers'],
    security,
    params: siteGroupManagerParamSchema,
    response: {
        200: responseEnvelope(siteGroupManagerSchema),
    },
};

/**
 * Fastify route schema for `POST /site-group-managers`.
 *
 * @remarks
 * `site_group_id` and `manager_user_id` are required.
 * `sites_group_manager_is_active` defaults to `true` server-side when
 * omitted. The service additionally validates that the target user
 * has the `manager` role and that the group belongs to the caller's
 * tenant (for non-super-admins).
 */
export const postSiteGroupManagerSchema = {
    tags: ['Site Group Managers'],
    security,
    body: requestEnvelope({
        type: 'object',
        required: ['site_group_id', 'manager_user_id'],
        properties: {
            site_group_id: { type: 'integer' },
            manager_user_id: { type: 'string', format: 'uuid' },
            sites_group_manager_is_active: { type: 'boolean' },
        },
    }),
    response: {
        201: responseEnvelope(siteGroupManagerSchema),
    },
};

/**
 * Fastify route schema for `PUT /site-group-managers/:id`.
 *
 * @remarks
 * Only the active flag is mutable; re-pointing the assignment is not
 * supported (delete-and-recreate keeps the `assigned_at` audit trail
 * honest).
 */
export const putSiteGroupManagerSchema = {
    tags: ['Site Group Managers'],
    security,
    params: siteGroupManagerParamSchema,
    body: requestEnvelope({
        type: 'object',
        required: ['sites_group_manager_is_active'],
        properties: {
            sites_group_manager_is_active: { type: 'boolean' },
        },
    }),
    response: {
        200: responseEnvelope(siteGroupManagerSchema),
    },
};

/**
 * Fastify route schema for `DELETE /site-group-managers/:id`.
 *
 * @remarks
 * On success returns `200` with an empty `data` object. There are no
 * dependent rows on a manager assignment, so deletion never raises
 * an FK violation.
 */
export const deleteSiteGroupManagerSchema = {
    tags: ['Site Group Managers'],
    security,
    params: siteGroupManagerParamSchema,
    response: {
        200: responseEnvelope({ type: 'object' }),
    },
};
