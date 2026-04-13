import { buildApp } from './app.js';
import { env } from './config/env.js';
import { keycloakAdmin } from './keycloak/keycloak-admin.service.js';

async function start(): Promise<void> {
  const app = await buildApp();

  await keycloakAdmin.authenticate();

  await app.listen({ port: env.port, host: '0.0.0.0' });

  const shutdown = async (): Promise<void> => {
    keycloakAdmin.destroy();
    await app.close();
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

start().catch((err: Error) => {
  console.error('Fatal startup error:', err.message);
  process.exit(1);
});
