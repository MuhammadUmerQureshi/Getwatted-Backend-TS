import KcAdminClient from '@keycloak/keycloak-admin-client';
import { env } from '../config/env.js';
import { UserRole } from '../types/jwt.types.js';

export interface CreateKeycloakUserParams {
  email: string;
  firstName: string;
  lastName: string;
  password: string;
  role: UserRole;
  companyId?: number;
}

/**
 * Thin wrapper around the Keycloak Admin REST client.
 *
 * Responsibilities:
 *  - Authenticate with admin credentials on startup
 *  - Re-authenticate every 50 s (before token expiry)
 *  - Create / delete users and set custom attributes
 *
 * Custom attributes set here mirror the Protocol Mapper config in Keycloak:
 *   user_role  → JWT claim `user_role`
 *   company_id → JWT claim `company_id`
 */
export class KeycloakAdminService {
  private readonly client: KcAdminClient;
  private refreshTimer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    this.client = new KcAdminClient({
      baseUrl: env.keycloak.url,
      realmName: 'master', // admin-cli lives in the master realm
    });
  }

  async authenticate(): Promise<void> {
    await this.client.auth({
      grantType: 'password',
      username: env.keycloak.adminUsername,
      password: env.keycloak.adminPassword,
      clientId: 'admin-cli',
    });
    this.scheduleRefresh();
    console.info('[Keycloak] Admin client authenticated');
  }

  private scheduleRefresh(): void {
    if (this.refreshTimer) clearTimeout(this.refreshTimer);
    this.refreshTimer = setTimeout(() => {
      this.authenticate().catch((err: Error) =>
        console.error('[Keycloak] Token refresh failed:', err.message),
      );
    }, 50_000);
  }

  async createUser(params: CreateKeycloakUserParams): Promise<string> {
    const attributes: Record<string, string[]> = {
      user_role: [params.role],
    };
    if (params.companyId != null) {
      attributes['company_id'] = [String(params.companyId)];
    }

    const { id } = await this.client.users.create({
      realm: env.keycloak.realm,
      username: params.email,
      email: params.email,
      firstName: params.firstName,
      lastName: params.lastName,
      enabled: true,
      emailVerified: true,
      attributes,
      credentials: [
        { type: 'password', value: params.password, temporary: false },
      ],
    });

    return id;
  }

  async deleteUser(keycloakId: string): Promise<void> {
    await this.client.users.del({ realm: env.keycloak.realm, id: keycloakId });
  }

  async updateAttributes(
    keycloakId: string,
    attributes: Record<string, string[]>,
  ): Promise<void> {
    await this.client.users.update(
      { realm: env.keycloak.realm, id: keycloakId },
      { attributes },
    );
  }

  async resetPassword(keycloakId: string, newPassword: string): Promise<void> {
    await this.client.users.resetPassword({
      realm: env.keycloak.realm,
      id: keycloakId,
      credential: { type: 'password', value: newPassword, temporary: false },
    });
  }

  destroy(): void {
    if (this.refreshTimer) clearTimeout(this.refreshTimer);
  }
}

/** Singleton — shared across the application lifecycle. */
export const keycloakAdmin = new KeycloakAdminService();
