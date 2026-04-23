import { createRemoteJWKSet, jwtVerify } from 'jose';
import type { FastifyRequest, FastifyReply } from 'fastify';
import { config } from '../config/index.js';
import type { JwtPayload, UserRole } from '../types/jwt.types.js';
import { UnauthorizedError, ForbiddenError } from '../errors/http-errors.js';

const JWKS = createRemoteJWKSet(
    new URL(`${config.keycloak.url}/realms/${config.keycloak.realm}/protocol/openid-connect/certs`)
);

const ISSUER = `${config.keycloak.url}/realms/${config.keycloak.realm}`;

export async function authenticate(request: FastifyRequest, _reply: FastifyReply): Promise<void> {
    const auth = request.headers.authorization;
    if (!auth?.startsWith('Bearer ')) throw new UnauthorizedError('Missing token');

    try {
        const { payload } = await jwtVerify(auth.slice(7), JWKS, {
            issuer: ISSUER,
            algorithms: ['RS256'],
        });
        request.user = payload as unknown as JwtPayload;
    } catch {
        throw new UnauthorizedError('Invalid or expired token');
    }
}

export function requireRole(...roles: UserRole[]) {
    return async function (request: FastifyRequest, _reply: FastifyReply): Promise<void> {
        if (!roles.includes(request.user.user_role)) {
            throw new ForbiddenError('Insufficient permissions');
        }
    };
}

export function requirePermission(permissionKey: string) {
    return async function (request: FastifyRequest, _reply: FastifyReply): Promise<void> {
        const result = await request.server.db.query<{ exists: boolean }>(
            `SELECT EXISTS (
                SELECT 1
                FROM role_permissions rp
                JOIN user_roles ur ON ur.user_role_id = rp.user_role_id
                JOIN permissions p  ON p.permission_id  = rp.permission_id
                WHERE ur.user_role_name = $1
                  AND p.permission_key  = $2
            ) AS exists`,
            [request.user.user_role, permissionKey]
        );
        if (!result.rows[0].exists) {
            throw new ForbiddenError('Insufficient permissions');
        }
    };
}