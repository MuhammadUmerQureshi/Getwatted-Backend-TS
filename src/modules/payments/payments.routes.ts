import type { FastifyInstance } from 'fastify';
import {
    listPayments,
    getPaymentById,
    createPayment,
    updatePayment,
    deletePayment,
} from './payments.controller.js';
import {
    listPaymentsSchema,
    getPaymentByIdSchema,
    createPaymentSchema,
    updatePaymentSchema,
    deletePaymentSchema,
} from './payments.schema.js';
import { requirePermission } from '../../plugins/auth.plugin.js';

export async function paymentsRoutes(fastify: FastifyInstance) {
    fastify.route({
        method: 'GET',
        url: '/',
        schema: listPaymentsSchema,
        preHandler: [requirePermission('payment:read')],
        handler: listPayments,
    });

    fastify.route({
        method: 'GET',
        url: '/:id',
        schema: getPaymentByIdSchema,
        preHandler: [requirePermission('payment:read')],
        handler: getPaymentById,
    });

    fastify.route({
        method: 'POST',
        url: '/',
        schema: createPaymentSchema,
        preHandler: [requirePermission('payment:create')],
        handler: createPayment,
    });

    fastify.route({
        method: 'PUT',
        url: '/:id',
        schema: updatePaymentSchema,
        preHandler: [requirePermission('payment:update')],
        handler: updatePayment,
    });

    fastify.route({
        method: 'DELETE',
        url: '/:id',
        schema: deletePaymentSchema,
        preHandler: [requirePermission('payment:delete')],
        handler: deletePayment,
    });
}