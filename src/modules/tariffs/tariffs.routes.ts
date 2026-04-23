import type { FastifyInstance } from 'fastify';
import {
    listTariffs,
    getTariffById,
    createTariff,
    updateTariff,
    deleteTariff,
} from './tariffs.controller.js';
import {
    listTariffsSchema,
    getTariffByIdSchema,
    createTariffSchema,
    updateTariffSchema,
    deleteTariffSchema,
} from './tariffs.schema.js';
import { requirePermission } from '../../plugins/auth.plugin.js';

export async function tariffsRoutes(fastify: FastifyInstance) {
    fastify.route({
        method: 'GET',
        url: '/',
        schema: listTariffsSchema,
        preHandler: [requirePermission('tariff:read')],
        handler: listTariffs,
    });

    fastify.route({
        method: 'GET',
        url: '/:id',
        schema: getTariffByIdSchema,
        preHandler: [requirePermission('tariff:read')],
        handler: getTariffById,
    });

    fastify.route({
        method: 'POST',
        url: '/',
        schema: createTariffSchema,
        preHandler: [requirePermission('tariff:create')],
        handler: createTariff,
    });

    fastify.route({
        method: 'PUT',
        url: '/:id',
        schema: updateTariffSchema,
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