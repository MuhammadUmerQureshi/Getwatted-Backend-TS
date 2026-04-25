export interface ServerConfig {
    port: number;
    nodeEnv: string;
}

export interface DatabaseConfig {
    url: string;
}

export interface KeycloakConfig {
    url: string;
    realm: string;
    adminClientId: string;
    adminClientSecret: string;
    clientId: string;
    clientSecret: string;
}

export interface LoggingConfig {
    level: string;
}

export interface StripeConfig {
    secretKey: string;
    webhookSecret: string;
}

export interface AppConfig {
    server: ServerConfig;
    database: DatabaseConfig;
    keycloak: KeycloakConfig;
    logging: LoggingConfig;
    stripe: StripeConfig;
}