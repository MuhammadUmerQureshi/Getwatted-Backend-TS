import fp from 'fastify-plugin';
import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { createRemoteJWKSet, jwtVerify, JWTPayload } from 'jose';
import { env } from '../config/env.js';
import { CsmsJwtPayload, KNOWN_ROLES } from '../types/jwt.types.js';
import { UnauthorizedError, ForbiddenError } from '../errors/http-errors.js';

/**
 * Registers three auth guards as Fastify decorators:
 *
 *  - `fastify.verifyToken`        — validates Bearer JWT; populates request.user
 *  - `fastify.requirePermission`  — checks role_permissions table for a given key
 *  - `fastify.superAdminOnly`     — hard-blocks non-super_admin callers
 *
 * Depends on: db-plugin (for permission DB queries).
 */
async function authPlugin(fastify: FastifyInstance): Promise<void> {
  const JWKS = createRemoteJWKSet(new URL(env.keycloak.jwksUrl));

  // ── verifyToken ─────────────────────────────────────────────────────────

  const verifyToken = async (
    request: FastifyRequest,
    _reply: FastifyReply,
  ): Promise<void> => {
    const auth = request.headers.authorization;
    if (!auth?.startsWith('Bearer ')) {
      throw new UnauthorizedError('Missing or malformed Authorization header');
    }

    let payload: JWTPayload;
    try {
      ({ payload } = await jwtVerify(auth.slice(7), JWKS, {
        issuer: `${env.keycloak.url}/realms/${env.keycloak.realm}`,
      }));
    } catch {
      throw new UnauthorizedError('Invalid or expired token');
    }

    const csms = payload as unknown as CsmsJwtPayload;

    if (!KNOWN_ROLES.includes(csms.user_role)) {
      throw new UnauthorizedError('Unknown role claim in token');
    }
    if (csms.user_role !== 'super_admin' && csms.company_id == null) {
      throw new UnauthorizedError('Missing company_id claim for tenant role');
    }

    request.user = csms;
  };

  // ── requirePermission ────────────────────────────────────────────────────

  const requirePermission = (permissionKey: string) => {
    return async (request: FastifyRequest, _reply: FastifyReply): Promise<void> => {
      const { user_role } = request.user;

      const { rows } = await fastify.db.query(
        `SELECT 1
         FROM   user_roles ur
         JOIN   role_permissions rp ON rp.role_id        = ur.user_role_id
         JOIN   permissions p        ON p.permission_id   = rp.permission_id
         WHERE  ur.user_role_name = $1
           AND  p.permission_key  = $2
         LIMIT  1`,
        [user_role, permissionKey],
      );

      if (rows.length === 0) {
        throw new ForbiddenError(
          `Role '${user_role}' lacks permission: ${permissionKey}`,
        );
      }
    };
  };

  // ── superAdminOnly ───────────────────────────────────────────────────────

  const superAdminOnly = async (
    request: FastifyRequest,
    _reply: FastifyReply,
  ): Promise<void> => {
    if (request.user.user_role !== 'super_admin') {
      throw new ForbiddenError('Super admin access required');
    }
  };

  fastify.decorate('verifyToken', verifyToken);
  fastify.decorate('requirePermission', requirePermission);
  fastify.decorate('superAdminOnly', superAdminOnly);
}

export default fp(authPlugin, {
  name: 'auth-plugin',
  dependencies: ['db-plugin'],
});
