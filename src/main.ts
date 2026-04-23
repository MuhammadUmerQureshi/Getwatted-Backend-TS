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

const app = fastify({ loggerInstance: logger });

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
await app.register(swaggerUi, { routePrefix: '/docs' });
await app.register(dbPlugin);
await app.register(errorHandlerPlugin);

app.get('/health', async (_request, _reply) => {
    return { status: 'ok' };
});

// Public routes
await app.register(authRoutes, { prefix: '/auth' });
await app.register(stripeWebhookRoutes, { prefix: '/webhooks' });

// Protected routes — authenticate hook fires for every route inside this scope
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

try {
    const address = await app.listen({ port: config.server.port });
    app.log.info(`Server is running at ${address}`);
} catch (err) {
    app.log.error(err);
    process.exit(1);
}