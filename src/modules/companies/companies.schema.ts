/**
 * JSON Schema definitions for the companies module.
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
 * {@link ../companies.types.js | companies.types.ts}; drift between the
 * two causes silent 500s when the service returns data that fails
 * response validation.
 *
 * Every schema is tagged `Companies` so Swagger UI groups them together,
 * and every schema declares `bearerAuth` so the spec advertises that the
 * endpoints require an authenticated request.
 *
 * @packageDocumentation
 */

/**
 * JSON Schema mirror of {@link Company}.
 *
 * @remarks
 * Used as the `data` payload inside the standard API response envelope
 * produced by {@link apiResponse}. Branding fields are nullable to match
 * the database columns.
 */
const companyObject = {
    type: 'object',
    properties: {
        company_id: { type: 'integer' },
        company_name: { type: 'string' },
        company_enabled: { type: 'boolean' },
        company_home_photo: { type: 'string', nullable: true },
        company_brand_colour: { type: 'string', nullable: true },
        company_brand_logo: { type: 'string', nullable: true },
        company_brand_favicon: { type: 'string', nullable: true },
        created_at: { type: 'string' },
        updated_at: { type: 'string' },
    },
};

/**
 * Wrap a payload schema in the service's standard response envelope.
 *
 * @param dataSchema - JSON Schema describing the `data` field of the response.
 * @returns A JSON Schema object with `message`, `request_id`, and `data` properties.
 *
 * @example
 * ```ts
 * response: {
 *     200: apiResponse(companyObject),
 * }
 * ```
 */
const apiResponse = (dataSchema: object) => ({
    type: 'object',
    properties: {
        message: { type: 'string' },
        request_id: { type: 'string' },
        data: dataSchema,
    },
});

/**
 * Schema for the `:id` URL parameter shared by single-resource routes.
 *
 * @remarks
 * Fastify will coerce the string from the URL into an integer here, so
 * downstream handlers receive a real `number` rather than a string.
 */
const idParam = {
    type: 'object',
    required: ['id'],
    properties: { id: { type: 'integer' } },
};

/**
 * Wrap a body payload in the service's standard request envelope.
 *
 * @param bodySchema - JSON Schema describing the `request_body` field.
 * @returns A JSON Schema object expecting `{ message?, request_info?, request_body }`.
 *
 * @remarks
 * All write endpoints (`POST`, `PUT`) accept this envelope rather than the
 * raw body so that callers can attach metadata (`message`, `request_info`)
 * for audit/logging without polluting the domain payload.
 */
const requestBody = (bodySchema: object) => ({
    type: 'object',
    required: ['request_body'],
    properties: {
        message: { type: 'string' },
        request_info: { type: 'object' },
        request_body: bodySchema,
    },
});

/**
 * Bearer-token security requirement applied to every route in the module.
 *
 * @remarks
 * Referenced in the OpenAPI spec as the `bearerAuth` scheme defined in
 * {@link ../../main.js | main.ts}.
 */
const security = [{ bearerAuth: [] }];

/**
 * Fastify route schema for `GET /companies`.
 *
 * @remarks
 * No body, no params. Returns an array of {@link Company}; the service
 * filters the array down to the caller's tenant unless they are
 * `super_admin`.
 */
export const listCompaniesSchema = {
    tags: ['Companies'],
    security,
    response: {
        200: apiResponse({ type: 'array', items: companyObject }),
    },
};

/**
 * Fastify route schema for `GET /companies/:id`.
 */
export const getCompanyByIdSchema = {
    tags: ['Companies'],
    security,
    params: idParam,
    response: {
        200: apiResponse(companyObject),
    },
};

/**
 * Fastify route schema for `POST /companies`.
 *
 * @remarks
 * `company_name` is the only required field; branding fields are optional
 * and can be filled in later via the update endpoint. A successful create
 * returns `201 Created`.
 */
export const createCompanySchema = {
    tags: ['Companies'],
    security,
    body: requestBody({
        type: 'object',
        required: ['company_name'],
        properties: {
            company_name: { type: 'string', minLength: 1 },
            company_home_photo: { type: 'string' },
            company_brand_colour: { type: 'string' },
            company_brand_logo: { type: 'string' },
            company_brand_favicon: { type: 'string' },
        },
    }),
    response: {
        201: apiResponse(companyObject),
    },
};

/**
 * Fastify route schema for `PUT /companies/:id`.
 *
 * @remarks
 * Every field in the body is optional — a partial update only writes the
 * columns that are present. An empty `request_body` is a valid no-op and
 * returns the existing row unchanged.
 */
export const updateCompanySchema = {
    tags: ['Companies'],
    security,
    params: idParam,
    body: requestBody({
        type: 'object',
        properties: {
            company_name: { type: 'string', minLength: 1 },
            company_enabled: { type: 'boolean' },
            company_home_photo: { type: 'string' },
            company_brand_colour: { type: 'string' },
            company_brand_logo: { type: 'string' },
            company_brand_favicon: { type: 'string' },
        },
    }),
    response: {
        200: apiResponse(companyObject),
    },
};

/**
 * Fastify route schema for `DELETE /companies/:id`.
 *
 * @remarks
 * On success returns `200` with an empty `data` object. The service rejects
 * deletes for companies with dependent rows (e.g. users) by mapping the
 * Postgres foreign-key violation to a `409 Conflict`.
 */
export const deleteCompanySchema = {
    tags: ['Companies'],
    security,
    params: idParam,
    response: {
        200: apiResponse({ type: 'object' }),
    },
};