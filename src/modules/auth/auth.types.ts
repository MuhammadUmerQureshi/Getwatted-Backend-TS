/**
 * Type definitions for the authentication module.
 *
 * @remarks
 * These shapes mirror the request and response contracts used by the
 * `/auth/login` endpoint and the upstream OAuth2 / Keycloak token endpoint
 * that {@link login} delegates to. Field names are kept in `snake_case` on
 * purpose so they pass through to and from the identity provider without
 * a re-mapping layer.
 *
 * @packageDocumentation
 */

/**
 * Request body accepted by the `POST /auth/login` endpoint.
 *
 * @remarks
 * Credentials are forwarded to the identity provider using the OAuth2
 * Resource Owner Password Credentials grant. The values are never logged
 * or persisted by this service.
 */
export interface LoginBody {
    /** End-user's email address, used as the login identifier. */
    email: string;

    /** Plain-text password submitted over TLS; exchanged for tokens and then discarded. */
    password: string;
}

/**
 * Token payload returned by `POST /auth/login`.
 *
 * @remarks
 * A thin pass-through of the upstream OAuth2 token response. Clients
 * should treat both tokens as opaque strings, attach `access_token` as a
 * bearer credential on subsequent API calls, and use `refresh_token` to
 * obtain a new access token once `expires_in` elapses.
 *
 * @see {@link https://datatracker.ietf.org/doc/html/rfc6749#section-5.1 | RFC 6749 §5.1 — OAuth2 access token response}
 */
export interface TokenResponse {
    /** Short-lived JWT presented as `Authorization: Bearer <token>` on protected routes. */
    access_token: string;

    /** Long-lived token used to mint a new {@link TokenResponse.access_token} without re-entering credentials. */
    refresh_token: string;

    /** Authentication scheme of {@link TokenResponse.access_token}; typically `"Bearer"`. */
    token_type: string;

    /** Lifetime of {@link TokenResponse.access_token}, in seconds from issuance. */
    expires_in: number;

    /** Lifetime of {@link TokenResponse.refresh_token}, in seconds from issuance. */
    refresh_expires_in: number;
}