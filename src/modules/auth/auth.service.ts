import { env } from '../../config/env.js';
import { UnauthorizedError } from '../../errors/http-errors.js';
import { KeycloakTokenResponse, LoginResponse } from './auth.types.js';

export class AuthService {
  private readonly tokenUrl: string;

  constructor() {
    this.tokenUrl = `${env.keycloak.url}/realms/${env.keycloak.realm}/protocol/openid-connect/token`;
  }

  async login(email: string, password: string): Promise<LoginResponse> {
    const body = new URLSearchParams({
      grant_type: 'password',
      client_id: env.keycloak.clientId,
      client_secret: env.keycloak.clientSecret,
      username: email,
      password,
    });

    const res = await fetch(this.tokenUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
    });

    const data = (await res.json()) as KeycloakTokenResponse;

    if (!res.ok) {
      throw new UnauthorizedError(data.error_description ?? 'Invalid credentials');
    }

    return {
      access_token: data.access_token,
      refresh_token: data.refresh_token,
      expires_in: data.expires_in,
      token_type: data.token_type,
    };
  }
}
