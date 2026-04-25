import KcAdminClient from '@keycloak/keycloak-admin-client';
import { config } from '../config/index.js';
import { createLogger } from '../logger/index.js';
import { BadRequestError, ConflictError, NotFoundError, InternalServerError } from '../errors/http-errors.js';

const log = createLogger('keycloak.admin');

export interface KeycloakUserAttributes {
    user_role?: string | null;
    company_id?: number | null;
}

export interface CreateKeycloakUserInput {
    email: string;
    firstName?: string;
    lastName?: string;
    password: string;
    attributes?: KeycloakUserAttributes;
}

export interface UpdateKeycloakUserInput {
    email?: string;
    firstName?: string;
    lastName?: string;
    attributes?: KeycloakUserAttributes;
}

function encodeAttrs(attrs: KeycloakUserAttributes | undefined): Record<string, string[] | undefined> {
    const out: Record<string, string[] | undefined> = {};
    if (!attrs) return out;
    for (const [key, value] of Object.entries(attrs)) {
        out[key] = value === null || value === undefined ? undefined : [String(value)];
    }
    return out;
}

class KeycloakAdminService {
    private client: KcAdminClient | null = null;
    private authedAt = 0;
    private readonly authTtlMs = 30_000;

    private async getClient(): Promise<KcAdminClient> {
        if (!this.client) {
            this.client = new KcAdminClient({
                baseUrl: config.keycloak.url,
                realmName: config.keycloak.realm,
            });
        }
        if (Date.now() - this.authedAt > this.authTtlMs) {
            try {
                await this.client.auth({
                    grantType: 'client_credentials',
                    clientId: config.keycloak.adminClientId,
                    clientSecret: config.keycloak.adminClientSecret,
                });
                this.authedAt = Date.now();
            } catch (err) {
                this.authedAt = 0;
                log.error({ err }, 'Failed to authenticate with Keycloak admin');
                throw new InternalServerError('Keycloak admin unavailable');
            }
        }
        return this.client;
    }

    async createUser(input: CreateKeycloakUserInput): Promise<string> {
        const client = await this.getClient();
        try {
            const attrs = encodeAttrs(input.attributes);
            const cleanAttrs: Record<string, string[]> = {};
            for (const [k, v] of Object.entries(attrs)) {
                if (v !== undefined) cleanAttrs[k] = v;
            }
            const res = await client.users.create({
                username: input.email,
                email: input.email,
                enabled: true,
                emailVerified: true,
                firstName: input.firstName,
                lastName: input.lastName,
                attributes: cleanAttrs,
                credentials: [{ type: 'password', value: input.password, temporary: false }],
            });
            return res.id;
        } catch (err) {
            throw this.mapError(err, 'create user');
        }
    }

    async updateUser(id: string, input: UpdateKeycloakUserInput): Promise<void> {
        const client = await this.getClient();
        try {
            const existing = await client.users.findOne({ id });
            if (!existing) throw new NotFoundError('User not found in Keycloak');

            const newAttrs: Record<string, string[]> = { ...(existing.attributes ?? {}) };
            if (input.attributes) {
                const incoming = encodeAttrs(input.attributes);
                for (const [key, value] of Object.entries(incoming)) {
                    if (value === undefined) {
                        delete newAttrs[key];
                    } else {
                        newAttrs[key] = value;
                    }
                }
            }

            await client.users.update({ id }, {
                email: input.email ?? existing.email,
                firstName: input.firstName ?? existing.firstName,
                lastName: input.lastName ?? existing.lastName,
                enabled: existing.enabled,
                emailVerified: existing.emailVerified,
                attributes: newAttrs,
            });
        } catch (err) {
            if (err instanceof NotFoundError) throw err;
            throw this.mapError(err, 'update user');
        }
    }

    async deleteUser(id: string): Promise<void> {
        const client = await this.getClient();
        try {
            await client.users.del({ id });
        } catch (err) {
            throw this.mapError(err, 'delete user');
        }
    }

    private mapError(err: unknown, action: string): Error {
        const response = (err as { response?: { status?: number; data?: { errorMessage?: string } } })?.response;
        const status = response?.status;
        const kcMessage = response?.data?.errorMessage
            ?? (err as { responseData?: { errorMessage?: string } })?.responseData?.errorMessage
            ?? (err as Error)?.message;
        if (status === 409) return new ConflictError(kcMessage ?? 'Conflict in Keycloak');
        if (status === 404) return new NotFoundError('User not found in Keycloak');
        if (status === 400) return new BadRequestError(kcMessage ?? 'Invalid request to Keycloak');
        log.error({ err, status, action }, 'Keycloak admin call failed');
        return new InternalServerError('Keycloak admin unavailable');
    }
}

export const keycloakAdmin = new KeycloakAdminService();