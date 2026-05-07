/**
 * Route registration for the payments module.
 *
 * @remarks
 * Wired into the root application at the `/payments` prefix from
 * inside the authenticated route scope in
 * {@link ../../main.js | main.ts}.
 *
 * @packageDocumentation
 */

import type { FastifyInstance } from 'fastify';
import {
    listPayments,
    getPaymentById,
    createPayment,
    updatePayment,
    deletePayment,
} from './payments.controller.js';
import {
    getPaymentsSchema,
    getPaymentSchema,
    postPaymentSchema,
    putPaymentSchema,
    deletePaymentSchema,
} from './payments.schema.js';
import { requirePermission } from '../../plugins/auth.plugin.js';

/**
 * Register the payments routes on a Fastify instance.
 */
export async function paymentsRoutes(fastify: FastifyInstance) {
    fastify.route({
        method: 'GET',
        url: '/',
        schema: getPaymentsSchema,
        preHandler: [requirePermission('payment:read')],
        handler: listPayments,
    });

    fastify.route({
        method: 'GET',
        url: '/:id',
        schema: getPaymentSchema,
        preHandler: [requirePermission('payment:read')],
        handler: getPaymentById,
    });

    fastify.route({
        method: 'POST',
        url: '/',
        schema: postPaymentSchema,
        preHandler: [requirePermission('payment:create')],
        handler: createPayment,
    });

    fastify.route({
        method: 'PUT',
        url: '/:id',
        schema: putPaymentSchema,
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
