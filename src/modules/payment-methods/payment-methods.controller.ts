import type { FastifyRequest, FastifyReply } from 'fastify';
import { PaymentMethodsService } from './payment-methods.service.js';
import type { ApiRequest } from '../../types/api.types.js';
import type { CreatePaymentMethodBody, UpdatePaymentMethodBody } from './payment-methods.types.js';

export async function listPaymentMethods(request: FastifyRequest, reply: FastifyReply) {
    const request_id = crypto.randomUUID();
    const service = new PaymentMethodsService(request.server.db);
    const data = await service.getAll(request.user);
    return reply.send({ message: 'OK', request_id, data });
}

export async function getPaymentMethodById(
    request: FastifyRequest<{ Params: { id: number } }>,
    reply: FastifyReply
) {
    const request_id = crypto.randomUUID();
    const service = new PaymentMethodsService(request.server.db);
    const data = await service.getById(request.params.id, request.user);
    return reply.send({ message: 'OK', request_id, data });
}

export async function createPaymentMethod(
    request: FastifyRequest<{ Body: ApiRequest<CreatePaymentMethodBody> }>,
    reply: FastifyReply
) {
    const request_id = crypto.randomUUID();
    const service = new PaymentMethodsService(request.server.db);
    const data = await service.create(request.body.request_body, request.user, request.server.db);
    return reply.status(201).send({ message: 'Created', request_id, data });
}

export async function updatePaymentMethod(
    request: FastifyRequest<{ Params: { id: number }; Body: ApiRequest<UpdatePaymentMethodBody> }>,
    reply: FastifyReply
) {
    const request_id = crypto.randomUUID();
    const service = new PaymentMethodsService(request.server.db);
    const data = await service.update(request.params.id, request.body.request_body, request.user);
    return reply.send({ message: 'OK', request_id, data });
}

export async function deletePaymentMethod(
    request: FastifyRequest<{ Params: { id: number } }>,
    reply: FastifyReply
) {
    const request_id = crypto.randomUUID();
    const service = new PaymentMethodsService(request.server.db);
    await service.delete(request.params.id, request.user);
    return reply.send({ message: 'Deleted', request_id, data: {} });
}
