/**
 * HTTP controllers for the payment-methods module.
 *
 * @remarks
 * Handlers delegate to {@link ../payment-methods.service.js | PaymentMethodsService};
 * tenant scoping, the Stripe attach/detach side-effects, and the
 * single-default invariant all live there.
 *
 * @packageDocumentation
 */

import type { FastifyRequest, FastifyReply } from 'fastify';
import { PaymentMethodsService } from './payment-methods.service.js';
import type { ApiRequest } from '../../types/api.types.js';
import type { CreatePaymentMethod, UpdatePaymentMethod } from './payment-methods.types.js';

/**
 * Handle `GET /payment-methods`.
 */
export async function listPaymentMethods(request: FastifyRequest, reply: FastifyReply) {
    const request_id = crypto.randomUUID();
    const service = new PaymentMethodsService(request.server.db);
    const data = await service.getAll(request.user);
    return reply.send({ message: 'OK', request_id, data });
}

/**
 * Handle `GET /payment-methods/:id`.
 */
export async function getPaymentMethodById(
    request: FastifyRequest<{ Params: { id: number } }>,
    reply: FastifyReply
) {
    const request_id = crypto.randomUUID();
    const service = new PaymentMethodsService(request.server.db);
    const data = await service.getById(request.params.id, request.user);
    return reply.send({ message: 'OK', request_id, data });
}

/**
 * Handle `POST /payment-methods`.
 *
 * @remarks
 * Forwards the request-scoped pool to the service so
 * `getOrCreateBillingProfile` can run its own queries against the same
 * connection.
 */
export async function createPaymentMethod(
    request: FastifyRequest<{ Body: ApiRequest<CreatePaymentMethod> }>,
    reply: FastifyReply
) {
    const request_id = request.body.request_id ?? crypto.randomUUID();
    const service = new PaymentMethodsService(request.server.db);
    const data = await service.create(request.body.request_body, request.user, request.server.db);
    return reply.status(201).send({ message: 'Created', request_id, data });
}

/**
 * Handle `PUT /payment-methods/:id`.
 */
export async function updatePaymentMethod(
    request: FastifyRequest<{ Params: { id: number }; Body: ApiRequest<UpdatePaymentMethod> }>,
    reply: FastifyReply
) {
    const request_id = request.body.request_id ?? crypto.randomUUID();
    const service = new PaymentMethodsService(request.server.db);
    const data = await service.update(request.params.id, request.body.request_body, request.user);
    return reply.send({ message: 'OK', request_id, data });
}

/**
 * Handle `DELETE /payment-methods/:id`.
 */
export async function deletePaymentMethod(
    request: FastifyRequest<{ Params: { id: number } }>,
    reply: FastifyReply
) {
    const request_id = crypto.randomUUID();
    const service = new PaymentMethodsService(request.server.db);
    await service.delete(request.params.id, request.user);
    return reply.send({ message: 'Deleted', request_id, data: {} });
}
