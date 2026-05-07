/**
 * Service layer for the authentication module.
 *
 * @remarks
 * Encapsulates the integration with the upstream Keycloak realm. All
 * outbound calls to the identity provider should flow through this
 * module so that retry, logging, and error-mapping policies live in one
 * place.
 *
 * **Differs from the standard CRUD-module template**:
 *
 * - No tenant scoping: `/auth/login` is the identity exchange — there
 *   is no authenticated tenant to scope against until the token is
 *   issued.
 * - No `mapDbError`: the module talks to Keycloak via HTTP, not
 *   Postgres, so there are no SQLSTATE codes to translate.
 *
 * @packageDocumentation
 */

import { config } from '../../config/index.js';
import { links } from '../../config/conf.js';
import type { LoginBody, TokenResponse } from './auth.types.js';
import { UnauthorizedError, InternalServerError } from '../../errors/http-errors.js';
import { createLogger } from '../../logger/index.js';

/**
 * Module-scoped logger. Tagging entries with `auth.service` makes it
 * easy to grep Keycloak-related errors out of the aggregated log stream.
 */
const log = createLogger('auth.service');

/**
 * Exchange user credentials for an OAuth2 token set.
 *
 * @param body - Validated login payload containing `email` and `password`.
 * @returns The full {@link TokenResponse} returned by Keycloak.
 *
 * @remarks
 * Performs the OAuth2 **Resource Owner Password Credentials** grant against
 * the realm configured in {@link config.keycloak}. The request is sent as
 * `application/x-www-form-urlencoded`, as required by the OAuth2 token
 * endpoint.
 *
 * Error mapping:
 *
 * - Network failure / fetch rejection → {@link InternalServerError}
 *   (`"Auth service unavailable"`). The underlying error is logged, never
 *   surfaced to the client.
 * - HTTP `401` from Keycloak → {@link UnauthorizedError}
 *   (`"Invalid credentials"`).
 * - Any other non-2xx → {@link InternalServerError}
 *   (`"Auth service unavailable"`), with the upstream status logged.
 *
 * The returned object is re-constructed explicitly rather than passed
 * through, so any additional fields Keycloak may emit are dropped before
 * reaching the client.
 *
 * @throws {@link UnauthorizedError} When Keycloak returns `401`.
 * @throws {@link InternalServerError} When Keycloak is unreachable or returns an unexpected status.
 *
 * @example
 * ```ts
 * const tokens = await login({ email: 'ada@example.com', password: 'hunter2' });
 * reply.send({ data: tokens });
 * ```
 */
export async function login(body: LoginBody): Promise<TokenResponse> {
    const { clientId, clientSecret } = config.keycloak;
    const tokenUrl = links.keycloakToken;

    const params = new URLSearchParams({
        grant_type: 'password',
        client_id: clientId,
        client_secret: clientSecret,
        username: body.email,
        password: body.password,
    });

    let res: Response;
    try {
        res = await fetch(tokenUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: params.toString(),
        });
    } catch (err) {
        log.error({ err }, 'Failed to reach Keycloak');
        throw new InternalServerError('Auth service unavailable');
    }

    if (res.status === 401) throw new UnauthorizedError('Invalid credentials');
    if (!res.ok) {
        log.error({ status: res.status }, 'Keycloak returned unexpected error');
        throw new InternalServerError('Auth service unavailable');
    }

    const data = await res.json() as TokenResponse;
    return {
        access_token: data.access_token,
        refresh_token: data.refresh_token,
        token_type: data.token_type,
        expires_in: data.expires_in,
        refresh_expires_in: data.refresh_expires_in,
    };
}