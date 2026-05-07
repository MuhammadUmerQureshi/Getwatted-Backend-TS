/**
 * JSON Schema definitions for the sites module.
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
 * {@link ../sites.types.js | sites.types.ts}; drift between the two
 * causes silent 500s when the service returns data that fails response
 * validation.
 *
 * Every schema is tagged `Sites` so Swagger UI groups them together,
 * and every schema declares `bearerAuth` so the spec advertises that the
 * endpoints require an authenticated request.
 *
 * @packageDocumentation
 */

import { responseEnvelope, requestEnvelope } from '../../schemas/common.schema.js';

/**
 * JSON Schema mirror of {@link Site}.
 *
 * @remarks
 * Used as the `data` payload inside the standard API response envelope
 * produced by {@link responseEnvelope}. Numeric `NUMERIC` columns are
 * declared as nullable strings to match the `node-postgres` serialised
 * shape. `company_name` and `sites_group_name` are joined-in display
 * fields, not columns on the `sites` table.
 */
const siteSchema = {
    type: 'object',
    properties: {
        site_id: { type: 'integer' },
        site_company_id: { type: 'integer' },
        site_enabled: { type: 'boolean' },
        site_name: { type: 'string' },
        site_group_id: { type: 'integer' },
        site_address: { type: 'string', nullable: true },
        site_city: { type: 'string', nullable: true },
        site_region: { type: 'string', nullable: true },
        site_country: { type: 'string', nullable: true },
        site_zip_code: { type: 'string', nullable: true },
        site_latitude: { type: 'string', nullable: true },
        site_longitude: { type: 'string', nullable: true },
        site_tax_rate: { type: 'string', nullable: true },
        site_contact_name: { type: 'string', nullable: true },
        site_contact_phone: { type: 'string', nullable: true },
        site_contact_email: { type: 'string', nullable: true },
        created_at: { type: 'string' },
        updated_at: { type: 'string' },
        company_name: { type: 'string' },
        sites_group_name: { type: 'string' },
    },
};

/**
 * Schema for the `:id` URL parameter shared by single-resource routes.
 *
 * @remarks
 * Fastify will coerce the string from the URL into an integer here, so
 * downstream handlers receive a real `number` rather than a string.
 */
const siteParamSchema = {
    type: 'object',
    required: ['id'],
    properties: { id: { type: 'integer' } },
};

/**
 * Bearer-token security requirement applied to every route in the module.
 *
 * @remarks
 * Referenced in the OpenAPI spec as the `bearerAuth` scheme defined in
 * {@link ../../main.js | main.ts}.
 */
const security = [{ bearerAuth: [] }];

/**
 * Fastify route schema for `GET /sites`.
 *
 * @remarks
 * No body, no params. Returns an array of {@link Site}; the service
 * filters the array down to the caller's tenant (or, for `manager`s,
 * the sites whose group they are assigned to) unless the caller is
 * `super_admin`.
 */
export const getSitesSchema = {
    tags: ['Sites'],
    security,
    response: {
        200: responseEnvelope({ type: 'array', items: siteSchema }),
    },
};

/**
 * Fastify route schema for `GET /sites/:id`.
 */
export const getSiteSchema = {
    tags: ['Sites'],
    security,
    params: siteParamSchema,
    response: {
        200: responseEnvelope(siteSchema),
    },
};

/**
 * Fastify route schema for `POST /sites`.
 *
 * @remarks
 * `site_name` and `site_group_id` are required. `site_company_id` is
 * super-admin-only — the service silently overrides any value supplied
 * by other roles with the caller's JWT `company_id`.
 */
export const postSiteSchema = {
    tags: ['Sites'],
    security,
    body: requestEnvelope({
        type: 'object',
        required: ['site_name', 'site_group_id'],
        properties: {
            site_name: { type: 'string', minLength: 1 },
            site_group_id: { type: 'integer' },
            site_company_id: { type: 'integer' },
            site_enabled: { type: 'boolean' },
            site_address: { type: 'string' },
            site_city: { type: 'string' },
            site_region: { type: 'string' },
            site_country: { type: 'string' },
            site_zip_code: { type: 'string' },
            site_latitude: { type: 'number' },
            site_longitude: { type: 'number' },
            site_tax_rate: { type: 'number' },
            site_contact_name: { type: 'string' },
            site_contact_phone: { type: 'string' },
            site_contact_email: { type: 'string', format: 'email' },
        },
    }),
    response: {
        201: responseEnvelope(siteSchema),
    },
};

/**
 * Fastify route schema for `PUT /sites/:id`.
 *
 * @remarks
 * Every field in the body is optional — a partial update only writes the
 * columns that are present. An empty `request_body` is a valid no-op and
 * returns the existing row unchanged. `site_company_id` is super-admin-only
 * and is stripped from non-super-admin requests by the service.
 */
export const putSiteSchema = {
    tags: ['Sites'],
    security,
    params: siteParamSchema,
    body: requestEnvelope({
        type: 'object',
        properties: {
            site_name: { type: 'string', minLength: 1 },
            site_group_id: { type: 'integer' },
            site_company_id: { type: 'integer' },
            site_enabled: { type: 'boolean' },
            site_address: { type: 'string' },
            site_city: { type: 'string' },
            site_region: { type: 'string' },
            site_country: { type: 'string' },
            site_zip_code: { type: 'string' },
            site_latitude: { type: 'number' },
            site_longitude: { type: 'number' },
            site_tax_rate: { type: 'number' },
            site_contact_name: { type: 'string' },
            site_contact_phone: { type: 'string' },
            site_contact_email: { type: 'string', format: 'email' },
        },
    }),
    response: {
        200: responseEnvelope(siteSchema),
    },
};

/**
 * Fastify route schema for `DELETE /sites/:id`.
 *
 * @remarks
 * On success returns `200` with an empty `data` object. The service
 * rejects deletes for sites with dependent rows (e.g. chargers) by
 * mapping the Postgres foreign-key violation to a `409 Conflict`.
 */
export const deleteSiteSchema = {
    tags: ['Sites'],
    security,
    params: siteParamSchema,
    response: {
        200: responseEnvelope({ type: 'object' }),
    },
};
