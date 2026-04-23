import type { FastifyInstance } from 'fastify';
import {
    listPaymentMethods,
    getPaymentMethodById,
    createPaymentMethod,
    updatePaymentMethod,
    deletePaymentMethod,
} from './payment-methods.controller.js';
import {
    listPaymentMethodsSchema,
    getPaymentMethodByIdSchema,
    createPaymentMethodSchema,
    updatePaymentMethodSchema,
    deletePaymentMethodSchema,
} from './payment-methods.schema.js';
import { requirePermission } from '../../plugins/auth.plugin.js';

export async function paymentMethodsRoutes(fastify: FastifyInstance) {
    fastify.route({
        method: 'GET',
        url: '/',
        schema: listPaymentMethodsSchema,
        preHandler: [requirePermission('payment_method:read')],
        handler: listPaymentMethods,
    });

    fastify.route({
        method: 'GET',
        url: '/:id',
        schema: getPaymentMethodByIdSchema,
        preHandler: [requirePermission('payment_method:read')],
        handler: getPaymentMethodById,
    });

    fastify.route({
        method: 'POST',
        url: '/',
        schema: createPaymentMethodSchema,
        preHandler: [requirePermission('payment_method:create')],
        handler: createPaymentMethod,
    });

    fastify.route({
        method: 'PUT',
        url: '/:id',
        schema: updatePaymentMethodSchema,
        preHandler: [requirePermission('payment_method:update')],
        handler: updatePaymentMethod,
    });

    fastify.route({
        method: 'DELETE',
        url: '/:id',
        schema: deletePaymentMethodSchema,
        preHandler: [requirePermission('payment_method:delete')],
        handler: deletePaymentMethod,
    });
}
