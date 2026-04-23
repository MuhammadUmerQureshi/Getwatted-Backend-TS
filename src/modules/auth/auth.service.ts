import { config } from '../../config/index.js';
import type { LoginBody, TokenResponse } from './auth.types.js';
import { UnauthorizedError, InternalServerError } from '../../errors/http-errors.js';
import { createLogger } from '../../logger/index.js';

const log = createLogger('auth.service');

export async function login(body: LoginBody): Promise<TokenResponse> {
    const { url, realm, clientId, clientSecret } = config.keycloak;
    const tokenUrl = `${url}/realms/${realm}/protocol/openid-connect/token`;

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