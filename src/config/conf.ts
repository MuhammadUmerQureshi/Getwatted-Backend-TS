import { config } from './index.js';

const realmBase = `${config.keycloak.url}/realms/${config.keycloak.realm}`;

export const links = {
    keycloakToken: `${realmBase}/protocol/openid-connect/token`,
    keycloakJwks: `${realmBase}/protocol/openid-connect/certs`,
    keycloakIssuer: realmBase,
};