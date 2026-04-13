import Fastify, { FastifyInstance } from 'fastify';
import swagger from '@fastify/swagger';
import swaggerUi from '@fastify/swagger-ui';
import { env } from './config/env.js';

// Plugins
import dbPlugin from './plugins/db.plugin.js';
import authPlugin from './plugins/auth.plugin.js';
import errorHandlerPlugin from './plugins/error-handler.plugin.js';

// Route modules
import { authRoutes } from './modules/auth/auth.routes.js';
import { companiesRoutes } from './modules/companies/companies.routes.js';
import { usersRoutes } from './modules/users/users.routes.js';
import { userRolesRoutes } from './modules/user-roles/user-roles.routes.js';
import { permissionsRoutes } from './modules/permissions/permissions.routes.js';
import { rolePermissionsRoutes } from './modules/role-permissions/role-permissions.routes.js';

export async function buildApp(): Promise<FastifyInstance> {
  const fastify = Fastify({
    logger: {
      level: env.nodeEnv === 'production' ? 'info' : 'debug',
      ...(env.nodeEnv !== 'production' && {
        transport: { target: 'pino-pretty' },
      }),
    },
  });

  // ── OpenAPI / Swagger ────────────────────────────────────────────────────
  await fastify.register(swagger, {
    openapi: {
      openapi: '3.0.0',
      info: {
        title: 'CSMS API',
        description: 'Company / Fleet Management System — multi-tenant RBAC API',
        version: '1.0.0',
      },
      components: {
        securitySchemes: {
          bearerAuth: {
            type: 'http',
            scheme: 'bearer',
            bearerFormat: 'JWT',
            description:
              'Keycloak-issued JWT. Obtain from: POST /api/auth/login',
          },
        },
      },
      security: [{ bearerAuth: [] }],
      tags: [
        { name: 'Health', description: 'Server health' },
        { name: 'Auth', description: 'Authentication' },
        { name: 'Companies', description: 'Company management' },
        { name: 'Users', description: 'User management' },
        { name: 'User Roles', description: 'Role definitions' },
        { name: 'Permissions', description: 'Permission keys (super_admin only)' },
        { name: 'Role Permissions', description: 'Role ↔ permission assignments (super_admin only)' },
      ],
    },
  });

  await fastify.register(swaggerUi, {
    routePrefix: '/docs',
    uiConfig: {
      docExpansion: 'list',
      deepLinking: true,
    },
  });

  // ── Plugins (order matters: db before auth) ──────────────────────────────
  await fastify.register(dbPlugin);
  await fastify.register(authPlugin);
  await fastify.register(errorHandlerPlugin);

  // ── Health check (no auth) ───────────────────────────────────────────────
  fastify.get('/health', {
    schema: {
      tags: ['Health'],
      summary: 'Health check',
      security: [],
      response: {
        200: { type: 'object', properties: { status: { type: 'string' } } },
      },
    },
    handler: async () => ({ status: 'ok' }),
  });

  // ── API routes ───────────────────────────────────────────────────────────
  fastify.register(authRoutes, { prefix: '/api/auth' });
  fastify.register(companiesRoutes, { prefix: '/api/companies' });
  fastify.register(usersRoutes, { prefix: '/api/users' });
  fastify.register(userRolesRoutes, { prefix: '/api/user-roles' });
  fastify.register(permissionsRoutes, { prefix: '/api/permissions' });
  fastify.register(rolePermissionsRoutes, { prefix: '/api/role-permissions' });

  return fastify;
}
