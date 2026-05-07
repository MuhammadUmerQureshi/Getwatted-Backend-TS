/**
 * Route registration for the tariffs module.
 *
 * @remarks
 * Wired into the root application at the `/tariffs` prefix from inside
 * the authenticated route scope in {@link ../../main.js | main.ts}.
 * Because the parent scope already attaches the `authenticate`
 * `onRequest` hook, every route here can assume `request.user` is
 * populated with a valid {@link JwtPayload}.
 *
 * Each route additionally declares its own permission requirement via
 * the {@link requirePermission} `preHandler`, so authorization is
 * co-located with the route definition.
 *
 * @packageDocumentation
 */

import type { FastifyInstance } from 'fastify';
import {
    listTariffs,
    getTariffById,
    createTariff,
    updateTariff,
    deleteTariff,
} from './tariffs.controller.js';
import {
    getTariffsSchema,
    getTariffSchema,
    postTariffSchema,
    putTariffSchema,
    deleteTariffSchema,
} from './tariffs.schema.js';
import { requirePermission } from '../../plugins/auth.plugin.js';

/**
 * Register the tariffs routes on a Fastify instance.
 *
 * @param fastify - The Fastify instance (or encapsulated scope) these
 * routes attach to. `main.ts` passes a scope prefixed with `/tariffs`,
 * so the URLs declared below are reachable as `/tariffs/...`.
 *
 * @remarks
 * Endpoint summary:
 *
 * | Method   | Path     | Permission        | Handler                | Schema                   |
 * | -------- | -------- | ----------------- | ---------------------- | ------------------------ |
 * | `GET`    | `/`      | `tariff:read`     | {@link listTariffs}    | {@link getTariffsSchema} |
 * | `GET`    | `/:id`   | `tariff:read`     | {@link getTariffById}  | {@link getTariffSchema}  |
 * | `POST`   | `/`      | `tariff:create`   | {@link createTariff}   | {@link postTariffSchema} |
 * | `PUT`    | `/:id`   | `tariff:update`   | {@link updateTariff}   | {@link putTariffSchema}  |
 * | `DELETE` | `/:id`   | `tariff:delete`   | {@link deleteTariff}   | {@link deleteTariffSchema} |
 *
 * @example
 * ```ts
 * await app.register(tariffsRoutes, { prefix: '/tariffs' });
 * ```
 */
export async function tariffsRoutes(fastify: FastifyInstance) {
    fastify.route({
        method: 'GET',
        url: '/',
        schema: getTariffsSchema,
        preHandler: [requirePermission('tariff:read')],
        handler: listTariffs,
    });

    fastify.route({
        method: 'GET',
        url: '/:id',
        schema: getTariffSchema,
        preHandler: [requirePermission('tariff:read')],
        handler: getTariffById,
    });

    fastify.route({
        method: 'POST',
        url: '/',
        schema: postTariffSchema,
        preHandler: [requirePermission('tariff:create')],
        handler: createTariff,
    });

    fastify.route({
        method: 'PUT',
        url: '/:id',
        schema: putTariffSchema,
        preHandler: [requirePermission('tariff:update')],
        handler: updateTariff,
    });

    fastify.route({
        method: 'DELETE',
        url: '/:id',
        schema: deleteTariffSchema,
        preHandler: [requirePermission('tariff:delete')],
        handler: deleteTariff,
    });
}