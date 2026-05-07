/**
 * Route registration for the payment-methods module.
 *
 * @remarks
 * Wired into the root application at the `/payment-methods` prefix
 * from inside the authenticated route scope in
 * {@link ../../main.js | main.ts}.
 *
 * @packageDocumentation
 */

import type { FastifyInstance } from 'fastify';
import {
    listPaymentMethods,
    getPaymentMethodById,
    createPaymentMethod,
    updatePaymentMethod,
    deletePaymentMethod,
} from './payment-methods.controller.js';
import {
    getPaymentMethodsSchema,
    getPaymentMethodSchema,
    postPaymentMethodSchema,
    putPaymentMethodSchema,
    deletePaymentMethodSchema,
} from './payment-methods.schema.js';
import { requirePermission } from '../../plugins/auth.plugin.js';

/**
 * Register the payment-methods routes on a Fastify instance.
 */
export async function paymentMethodsRoutes(fastify: FastifyInstance) {
    fastify.route({
        method: 'GET',
        url: '/',
        schema: getPaymentMethodsSchema,
        preHandler: [requirePermission('payment_method:read')],
        handler: listPaymentMethods,
    });

    fastify.route({
        method: 'GET',
        url: '/:id',
        schema: getPaymentMethodSchema,
        preHandler: [requirePermission('payment_method:read')],
        handler: getPaymentMethodById,
    });

    fastify.route({
        method: 'POST',
        url: '/',
        schema: postPaymentMethodSchema,
        preHandler: [requirePermission('payment_method:create')],
        handler: createPaymentMethod,
    });

    fastify.route({
        method: 'PUT',
        url: '/:id',
        schema: putPaymentMethodSchema,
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
