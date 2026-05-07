/**
 * Fastify JSON Schemas for the site-groups module.
 *
 * @remarks
 * Every schema in this file feeds two systems at once:
 *
 * 1. Fastify's request/response validation pipeline (rejects malformed
 *    inputs before they reach the controller; coerces `params.id` to
 *    `number`).
 * 2. `@fastify/swagger`, which scrapes the schemas under the
 *    `Site Groups` tag to render the `/docs` OpenAPI page.
 *
 * Body and response shapes are wrapped with the project-wide
 * {@link ../../schemas/common.schema.js | requestEnvelope} /
 * {@link ../../schemas/common.schema.js | responseEnvelope} helpers so
 * the `{ message?, request_info?, request_body }` and
 * `{ message, request_id, data }` envelopes stay byte-identical across
 * modules. **Do not** redefine the envelopes inline — divergences
 * silently break OpenAPI doc consistency.
 *
 * The schemas declared here must stay in lock-step with the interfaces
 * in {@link ./site-groups.types.js | site-groups.types.ts}; a mismatch
 * surfaces as a 500 from response validation rather than a compile-time
 * error.
 *
 * Every endpoint declares `security: [{ bearerAuth: [] }]` because the
 * routes mount inside the authenticated scope and demand a JWT.
 *
 * @packageDocumentation
 */

import { requestEnvelope, responseEnvelope } from '../../schemas/common.schema.js';

/**
 * JSON Schema for the {@link SiteGroup} read shape.
 */
const siteGroupObject = {
    type: 'object',
    properties: {
        sites_group_id: { type: 'integer' },
        sites_group_company_id: { type: 'integer' },
        sites_group_name: { type: 'string' },
        sites_group_enabled: { type: 'boolean' },
        created_at: { type: 'string' },
        updated_at: { type: 'string' },
        company_name: { type: 'string' },
    },
};

/**
 * Path parameter shape for `/:id` routes. Fastify coerces the captured
 * string to an integer before the handler runs.
 */
const idParam = {
    type: 'object',
    required: ['id'],
    properties: { id: { type: 'integer' } },
};

const security = [{ bearerAuth: [] }];

/**
 * Schema for `GET /site-groups` — list groups visible to the caller.
 *
 * @remarks
 * The service applies role-based filtering: super-admins see every
 * group, managers see only groups they are assigned to in
 * `sites_group_managers`, everyone else sees their tenant's groups.
 */
export const getSiteGroupsSchema = {
    tags: ['Site Groups'],
    security,
    response: {
        200: responseEnvelope({ type: 'array', items: siteGroupObject }),
    },
};

/**
 * Schema for `GET /site-groups/:id` — fetch one group by id.
 *
 * @remarks
 * Returns 403 for managers who are not assigned to the group, and 403
 * for non-super-admin callers from another tenant.
 */
export const getSiteGroupSchema = {
    tags: ['Site Groups'],
    security,
    params: idParam,
    response: {
        200: responseEnvelope(siteGroupObject),
    },
};

/**
 * Schema for `POST /site-groups` — create a new group.
 *
 * @remarks
 * `sites_group_company_id` is super-admin-only. The service ignores
 * any client-supplied value for non-super-admins and stamps the group
 * with the caller's JWT `company_id`. A unique constraint on
 * `(sites_group_company_id, sites_group_name)` raises a 409 on
 * duplicates; an unknown `sites_group_company_id` raises a 404 with
 * "Company not found".
 */
export const postSiteGroupSchema = {
    tags: ['Site Groups'],
    security,
    body: requestEnvelope({
        type: 'object',
        required: ['sites_group_name'],
        properties: {
            sites_group_name: { type: 'string', minLength: 1 },
            sites_group_enabled: { type: 'boolean' },
            sites_group_company_id: { type: 'integer' },
        },
    }),
    response: {
        201: responseEnvelope(siteGroupObject),
    },
};

/**
 * Schema for `PUT /site-groups/:id` — partial update.
 *
 * @remarks
 * Every field is optional. Sending an empty body returns the existing
 * row unchanged. `sites_group_company_id` is stripped from the body
 * for non-super-admin callers before the UPDATE runs.
 */
export const putSiteGroupSchema = {
    tags: ['Site Groups'],
    security,
    params: idParam,
    body: requestEnvelope({
        type: 'object',
        properties: {
            sites_group_name: { type: 'string', minLength: 1 },
            sites_group_enabled: { type: 'boolean' },
            sites_group_company_id: { type: 'integer' },
        },
    }),
    response: {
        200: responseEnvelope(siteGroupObject),
    },
};

/**
 * Schema for `DELETE /site-groups/:id`.
 *
 * @remarks
 * The service refuses to delete a group that still has associated
 * sites, surfacing a 409 with a domain-specific message.
 */
export const deleteSiteGroupSchema = {
    tags: ['Site Groups'],
    security,
    params: idParam,
    response: {
        200: responseEnvelope({ type: 'object' }),
    },
};
