/**
 * JSON Schema definitions for the connectors module.
 *
 * @remarks
 * These schemas power runtime validation (Fastify + Ajv) and OpenAPI
 * documentation (`@fastify/swagger`). Field shapes here must stay in
 * lock-step with the TypeScript types in
 * {@link ../connectors.types.js | connectors.types.ts}; drift causes
 * silent 500s when the service returns data that fails response
 * validation.
 *
 * Single-resource routes use a 3-part composite
 * `:site_id/:charger_id/:connector_id` URL because the connectors
 * table has a 4-part composite primary key (the company portion is
 * resolved server-side).
 *
 * @packageDocumentation
 */

import { responseEnvelope, requestEnvelope } from '../../schemas/common.schema.js';

/**
 * JSON Schema mirror of {@link Connector}.
 */
const connectorSchema = {
    type: 'object',
    properties: {
        connector_id: { type: 'integer' },
        connector_company_id: { type: 'integer' },
        connector_site_id: { type: 'integer' },
        connector_charger_id: { type: 'integer' },
        connector_type: { type: 'string', nullable: true },
        connector_enabled: { type: 'boolean' },
        connector_status: { type: 'string', nullable: true },
        connector_max_volt: { type: 'number', nullable: true },
        connector_max_amp: { type: 'number', nullable: true },
        created_at: { type: 'string' },
        updated_at: { type: 'string' },
        company_name: { type: 'string' },
        site_name: { type: 'string' },
        charger_name: { type: 'string' },
    },
};

/**
 * Composite URL params shared by single-resource routes.
 */
const connectorCompositeParamSchema = {
    type: 'object',
    required: ['site_id', 'charger_id', 'connector_id'],
    properties: {
        site_id: { type: 'integer' },
        charger_id: { type: 'integer' },
        connector_id: { type: 'integer' },
    },
};

/**
 * Bearer-token security requirement applied to every route in the module.
 */
const security = [{ bearerAuth: [] }];

/**
 * Fastify route schema for `GET /connectors`.
 */
export const getConnectorsSchema = {
    tags: ['Connectors'],
    security,
    response: {
        200: responseEnvelope({ type: 'array', items: connectorSchema }),
    },
};

/**
 * Fastify route schema for `GET /connectors/:site_id/:charger_id/:connector_id`.
 */
export const getConnectorSchema = {
    tags: ['Connectors'],
    security,
    params: connectorCompositeParamSchema,
    response: {
        200: responseEnvelope(connectorSchema),
    },
};

/**
 * Fastify route schema for `POST /connectors`.
 */
export const postConnectorSchema = {
    tags: ['Connectors'],
    security,
    body: requestEnvelope({
        type: 'object',
        required: ['connector_id', 'connector_charger_id', 'connector_site_id'],
        properties: {
            connector_id: { type: 'integer' },
            connector_charger_id: { type: 'integer' },
            connector_site_id: { type: 'integer' },
            connector_company_id: { type: 'integer' },
            connector_type: { type: 'string' },
            connector_enabled: { type: 'boolean' },
            connector_status: { type: 'string' },
            connector_max_volt: { type: 'number' },
            connector_max_amp: { type: 'number' },
        },
    }),
    response: {
        201: responseEnvelope(connectorSchema),
    },
};

/**
 * Fastify route schema for `PUT /connectors/:site_id/:charger_id/:connector_id`.
 */
export const putConnectorSchema = {
    tags: ['Connectors'],
    security,
    params: connectorCompositeParamSchema,
    body: requestEnvelope({
        type: 'object',
        properties: {
            connector_type: { type: 'string' },
            connector_enabled: { type: 'boolean' },
            connector_status: { type: 'string' },
            connector_max_volt: { type: 'number' },
            connector_max_amp: { type: 'number' },
        },
    }),
    response: {
        200: responseEnvelope(connectorSchema),
    },
};

/**
 * Fastify route schema for `DELETE /connectors/:site_id/:charger_id/:connector_id`.
 */
export const deleteConnectorSchema = {
    tags: ['Connectors'],
    security,
    params: connectorCompositeParamSchema,
    response: {
        200: responseEnvelope({ type: 'object' }),
    },
};
