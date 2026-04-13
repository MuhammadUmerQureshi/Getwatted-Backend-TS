import { readFileSync } from 'fs';
import { resolve } from 'path';

interface AppConfig {
  server: { port: number; nodeEnv: string };
  database: { url: string };
  keycloak: {
    url: string;
    realm: string;
    adminUsername: string;
    adminPassword: string;
    clientId: string;
    clientSecret: string;
  };
}

function loadConfig(): AppConfig {
  const configPath = resolve(process.cwd(), 'config.json');
  const raw = readFileSync(configPath, 'utf-8');
  return JSON.parse(raw) as AppConfig;
}

const raw = loadConfig();

export const env = {
  port: raw.server.port,
  nodeEnv: raw.server.nodeEnv,
  database: {
    url: raw.database.url,
  },
  keycloak: {
    url: raw.keycloak.url,
    realm: raw.keycloak.realm,
    adminUsername: raw.keycloak.adminUsername,
    adminPassword: raw.keycloak.adminPassword,
    clientId: raw.keycloak.clientId,
    clientSecret: raw.keycloak.clientSecret,
    get jwksUrl() {
      return `${raw.keycloak.url}/realms/${raw.keycloak.realm}/protocol/openid-connect/certs`;
    },
  },
} as const;
