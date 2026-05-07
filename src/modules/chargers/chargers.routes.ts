/**
 * Route registration for the chargers module.
 *
 * @remarks
 * Wired into the root application at the `/chargers` prefix from
 * inside the authenticated route scope in
 * {@link ../../main.js | main.ts}. Single-resource routes use a
 * composite `:site_id/:charger_id` URL because the chargers table
 * has a composite primary key.
 *
 * Each route declares its own permission requirement via the
 * {@link requirePermission} `preHandler`.
 *
 * @packageDocumentation
 */

import type { FastifyInstance } from 'fastify';
import {
    listChargers,
    getChargerById,
    createCharger,
    updateCharger,
    deleteCharger,
} from './chargers.controller.js';
import {
    getChargersSchema,
    getChargerSchema,
    postChargerSchema,
    putChargerSchema,
    deleteChargerSchema,
} from './chargers.schema.js';
import { requirePermission } from '../../plugins/auth.plugin.js';

/**
 * Register the chargers routes on a Fastify instance.
 *
 * @remarks
 * Endpoint summary:
 *
 * | Method   | Path                      | Permission         | Handler              | Schema                |
 * | -------- | ------------------------- | ------------------ | -------------------- | --------------------- |
 * | `GET`    | `/`                       | `charger:read`     | {@link listChargers} | {@link getChargersSchema}|
 * | `GET`    | `/:site_id/:charger_id`   | `charger:read`     | {@link getChargerById}| {@link getChargerSchema}|
 * | `POST`   | `/`                       | `charger:create`   | {@link createCharger}| {@link postChargerSchema}|
 * | `PUT`    | `/:site_id/:charger_id`   | `charger:update`   | {@link updateCharger}| {@link putChargerSchema}|
 * | `DELETE` | `/:site_id/:charger_id`   | `charger:delete`   | {@link deleteCharger}| {@link deleteChargerSchema}|
 */
export async function chargersRoutes(fastify: FastifyInstance) {
    fastify.route({
        method: 'GET',
        url: '/',
        schema: getChargersSchema,
        preHandler: [requirePermission('charger:read')],
        handler: listChargers,
    });

    fastify.route({
        method: 'GET',
        url: '/:site_id/:charger_id',
        schema: getChargerSchema,
        preHandler: [requirePermission('charger:read')],
        handler: getChargerById,
    });

    fastify.route({
        method: 'POST',
        url: '/',
        schema: postChargerSchema,
        preHandler: [requirePermission('charger:create')],
        handler: createCharger,
    });

    fastify.route({
        method: 'PUT',
        url: '/:site_id/:charger_id',
        schema: putChargerSchema,
        preHandler: [requirePermission('charger:update')],
        handler: updateCharger,
    });

    fastify.route({
        method: 'DELETE',
        url: '/:site_id/:charger_id',
        schema: deleteChargerSchema,
        preHandler: [requirePermission('charger:delete')],
        handler: deleteCharger,
    });
}
