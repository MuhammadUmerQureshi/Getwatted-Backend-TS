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
 * The login body is **not** wrapped in the standard `request_body`
 * envelope used elsewhere — it is the OAuth2 Resource Owner Password
 * Credentials grant body, and the flat shape is what the upstream
 * Keycloak endpoint expects callers to mirror.
 *
 * @packageDocumentation
 */

import { responseEnvelope } from '../../schemas/common.schema.js';

/**
 * Shape of the OAuth2 token payload returned by the identity provider.
 *
 * @remarks
 * Mirrors {@link TokenResponse}. Used as the `data` wrapper inside the
 * standard API response envelope produced by {@link responseEnvelope}.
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
 * Fastify route schema for `POST /auth/login`.
 *
 * @remarks
 * - `body` — requires a valid email and a non-empty password (flat
 *   shape, not the project's standard request envelope).
 * - `response.200` — standard envelope containing a {@link TokenResponse}.
 *
 * Tagged `Auth` so Swagger UI groups it under the Authentication section.
 */
export const postLoginSchema = {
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
        200: responseEnvelope(tokenObject),
    },
};
