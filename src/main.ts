/**
 * Entry point for the Getwatted API server.
 *
 * @remarks
 * Bootstraps the Fastify HTTP server and composes the application:
 *
 * - Registers the OpenAPI / Swagger documentation plugins.
 * - Establishes the database connection via {@link dbPlugin}.
 * - Mounts the global error handler via {@link errorHandlerPlugin}.
 * - Exposes public routes (`/health`, `/auth`, `/webhooks`).
 * - Mounts authenticated routes behind the {@link authenticate} hook.
 *
 * Each feature lives under `src/modules/<feature>` with its own
 * `*.routes.ts` file. This file is solely responsible for composition —
 * wiring plugins and routes together and starting the listener.
 *
 * @packageDocumentation
 */

import fastify from 'fastify';
import swagger from '@fastify/swagger';
import swaggerUi from '@fastify/swagger-ui';
import { logger } from './logger/index.js';
import { config } from './config/index.js';
import dbPlugin from './plugins/db.plugin.js';
import errorHandlerPlugin from './plugins/error-handler.plugin.js';
import { authenticate } from './plugins/auth.plugin.js';
import { authRoutes } from './modules/auth/auth.routes.js';
import { userRolesRoutes } from './modules/user-roles/user-roles.routes.js';
import { permissionsRoutes } from './modules/permissions/permissions.routes.js';
import { rolePermissionsRoutes } from './modules/role-permissions/role-permissions.routes.js';
import { companiesRoutes } from './modules/companies/companies.routes.js';
import { usersRoutes } from './modules/users/users.routes.js';
import { siteGroupsRoutes } from './modules/site-groups/site-groups.routes.js';
import { sitesRoutes } from './modules/sites/sites.routes.js';
import { siteGroupManagersRoutes } from './modules/site-group-managers/site-group-managers.routes.js';
import { tariffsRoutes } from './modules/tariffs/tariffs.routes.js';
import { driverGroupsRoutes } from './modules/drivers-groups/drivers-groups.routes.js';
import { driversRoutes } from './modules/drivers/drivers.routes.js';
import { chargersRoutes } from './modules/chargers/chargers.routes.js';
import { connectorsRoutes } from './modules/connectors/connectors.routes.js';
import { chargingSessionsRoutes } from './modules/charging-sessions/charging-sessions.routes.js';
import { billingProfilesRoutes } from './modules/billing-profiles/billing-profiles.routes.js';
import { paymentMethodsRoutes } from './modules/payment-methods/payment-methods.routes.js';
import { paymentsRoutes } from './modules/payments/payments.routes.js';
import { stripeWebhookRoutes } from './modules/webhooks/stripe-webhook.routes.js';

/**
 * The root Fastify application instance.
 *
 * @remarks
 * Configured with the shared {@link logger} so all plugins and route
 * handlers emit logs through a single pino instance.
 */
const app = fastify({ loggerInstance: logger });

/**
 * Register the OpenAPI spec generator.
 *
 * @remarks
 * Declares a `bearerAuth` security scheme (JWT) that protected routes
 * reference in their schemas. The generated spec is served by
 * `@fastify/swagger-ui` below.
 */
await app.register(swagger, {
    openapi: {
        info: { title: 'Getwatted API', version: '1.0.0' },
        components: {
            securitySchemes: {
                bearerAuth: {
                    type: 'http',
                    scheme: 'bearer',
                    bearerFormat: 'JWT',
                },
            },
        },
    }
});

/**
 * Mount the interactive Swagger UI at `/docs`.
 */
await app.register(swaggerUi, { routePrefix: '/docs' });

/**
 * Register core infrastructure plugins.
 *
 * @remarks
 * - {@link dbPlugin} establishes the database connection pool and decorates
 *   the Fastify instance so handlers can reach the DB via `app.db`.
 * - {@link errorHandlerPlugin} installs the global error handler, mapping
 *   thrown errors to consistent HTTP status codes and JSON responses.
 *
 * Order matters: both must be registered before any route so handlers can
 * rely on `app.db` and on uniform error reporting.
 */
await app.register(dbPlugin);
await app.register(errorHandlerPlugin);

/**
 * Liveness probe.
 *
 * @returns An object `{ status: 'ok' }` indicating the process is up and
 * able to serve requests. Does not check downstream dependencies.
 *
 * @example
 * ```http
 * GET /health  ->  200 { "status": "ok" }
 * ```
 */
app.get('/health', async (_request, _reply) => {
    return { status: 'ok' };
});

/**
 * Public (unauthenticated) route groups.
 *
 * @remarks
 * - `/auth` hosts the login/token endpoints — it must be reachable without
 *   an access token, otherwise clients could never obtain one.
 * - `/webhooks` receives server-to-server callbacks (e.g. Stripe) that are
 *   authenticated per-request via signature verification inside the route,
 *   not via the JWT hook.
 */
await app.register(authRoutes, { prefix: '/auth' });
await app.register(stripeWebhookRoutes, { prefix: '/webhooks' });

/**
 * Authenticated route scope.
 *
 * @remarks
 * An encapsulated Fastify context whose `onRequest` hook runs
 * {@link authenticate} before every handler. Any route registered inside
 * this scope requires a valid bearer token; routes outside it do not.
 */
await app.register(async (protectedApp) => {
    protectedApp.addHook('onRequest', authenticate);
    await protectedApp.register(userRolesRoutes, { prefix: '/user-roles' });
    await protectedApp.register(permissionsRoutes, { prefix: '/permissions' });
    await protectedApp.register(rolePermissionsRoutes, { prefix: '/role-permissions' });
    await protectedApp.register(companiesRoutes, { prefix: '/companies' });
    await protectedApp.register(usersRoutes, { prefix: '/users' });
    await protectedApp.register(siteGroupsRoutes, { prefix: '/site-groups' });
    await protectedApp.register(sitesRoutes, { prefix: '/sites' });
    await protectedApp.register(siteGroupManagersRoutes, { prefix: '/site-group-managers' });
    await protectedApp.register(tariffsRoutes, { prefix: '/tariffs' });
    await protectedApp.register(driverGroupsRoutes, { prefix: '/driver-groups' });
    await protectedApp.register(driversRoutes, { prefix: '/drivers' });
    await protectedApp.register(chargersRoutes, { prefix: '/chargers' });
    await protectedApp.register(connectorsRoutes, { prefix: '/connectors' });
    await protectedApp.register(chargingSessionsRoutes, { prefix: '/charging-sessions' });
    await protectedApp.register(billingProfilesRoutes, { prefix: '/billing-profiles' });
    await protectedApp.register(paymentMethodsRoutes, { prefix: '/payment-methods' });
    await protectedApp.register(paymentsRoutes, { prefix: '/payments' });
});

/**
 * Start the HTTP listener.
 *
 * @remarks
 * Binds to the port configured in {@link config.server.port}. On a fatal
 * startup error (port in use, DB unreachable, etc.) the error is logged
 * and the process exits with code `1` so the supervisor can restart it.
 *
 * @throws Any error surfaced by `app.listen` — caught locally, logged,
 * and converted into `process.exit(1)`.
 */
try {
    const address = await app.listen({ port: config.server.port });
    app.log.info(`Server is running at ${address}`);
} catch (err) {
    app.log.error(err);
    process.exit(1);
}