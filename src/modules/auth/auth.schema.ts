/**
 * JSON Schema definitions for the authentication module.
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
 * {@link ../auth.types.js | auth.types.ts}; drift between the two causes
 * silent 500s when the service returns data that fails response validation.
 *
 * @packageDocumentation
 */

/**
 * Shape of the OAuth2 token payload returned by the identity provider.
 *
 * @remarks
 * Mirrors {@link TokenResponse}. Used as the `data` wrapper inside the
 * standard API response envelope produced by {@link apiResponse}.
 */
const tokenObject = {
    type: 'object',
    properties: {
        access_token: { type: 'string' },
        refresh_token: { type: 'string' },
        token_type: { type: 'string' },
        expires_in: { type: 'integer' },
        refresh_expires_in: { type: 'integer' },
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
 *     200: apiResponse(tokenObject),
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
 * Fastify route schema for `POST /auth/login`.
 *
 * @remarks
 * - `body` — requires a valid email and a non-empty password.
 * - `response.200` — standard envelope containing a {@link TokenResponse}.
 *
 * Tagged `Auth` so Swagger UI groups it under the Authentication section.
 */
export const loginSchema = {
    tags: ['Auth'],
    body: {
        type: 'object',
        required: ['email', 'password'],
        properties: {
            email: { type: 'string', format: 'email' },
            password: { type: 'string', minLength: 1 },
        },
    },
    response: {
        200: apiResponse(tokenObject),
    },
};