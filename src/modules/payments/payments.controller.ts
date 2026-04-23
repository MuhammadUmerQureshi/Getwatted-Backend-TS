import type { FastifyRequest, FastifyReply } from 'fastify';
import { PaymentsService } from './payments.service.js';
import type { ApiRequest } from '../../types/api.types.js';
import type { CreatePaymentBody, UpdatePaymentBody } from './payments.types.js';

export async function listPayments(request: FastifyRequest, reply: FastifyReply) {
    const request_id = crypto.randomUUID();
    const service = new PaymentsService(request.server.db);
    const data = await service.getAll(request.user);
    return reply.send({ message: 'OK', request_id, data });
}

export async function getPaymentById(
    request: FastifyRequest<{ Params: { id: number } }>,
    reply: FastifyReply
) {
    const request_id = crypto.randomUUID();
    const service = new PaymentsService(request.server.db);
    const data = await service.getById(request.params.id, request.user);
    return reply.send({ message: 'OK', request_id, data });
}

export async function createPayment(
    request: FastifyRequest<{ Body: ApiRequest<CreatePaymentBody> }>,
    reply: FastifyReply
) {
    const request_id = crypto.randomUUID();
    const service = new PaymentsService(request.server.db);
    const data = await service.create(request.body.request_body, request.user);
    return reply.status(201).send({ message: 'Created', request_id, data });
}

export async function updatePayment(
    request: FastifyRequest<{ Params: { id: number }; Body: ApiRequest<UpdatePaymentBody> }>,
    reply: FastifyReply
) {
    const request_id = crypto.randomUUID();
    const service = new PaymentsService(request.server.db);
    const data = await service.update(request.params.id, request.body.request_body, request.user);
    return reply.send({ message: 'OK', request_id, data });
}

export async function deletePayment(
    request: FastifyRequest<{ Params: { id: number } }>,
    reply: FastifyReply
) {
    const request_id = crypto.randomUUID();
    const service = new PaymentsService(request.server.db);
    await service.delete(request.params.id, request.user);
    return reply.send({ message: 'Deleted', request_id, data: {} });
}