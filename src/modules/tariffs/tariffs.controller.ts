import type { FastifyRequest, FastifyReply } from 'fastify';
import { TariffsService } from './tariffs.service.js';
import type { ApiRequest } from '../../types/api.types.js';
import type { CreateTariffBody, UpdateTariffBody } from './tariffs.types.js';

export async function listTariffs(request: FastifyRequest, reply: FastifyReply) {
    const request_id = crypto.randomUUID();
    const service = new TariffsService(request.server.db);
    const tariffs = await service.getAll(request.user);
    return reply.send({ message: 'OK', request_id, data: tariffs });
}

export async function getTariffById(
    request: FastifyRequest<{ Params: { id: number } }>,
    reply: FastifyReply
) {
    const request_id = crypto.randomUUID();
    const service = new TariffsService(request.server.db);
    const tariff = await service.getById(request.params.id, request.user);
    return reply.send({ message: 'OK', request_id, data: tariff });
}

export async function createTariff(
    request: FastifyRequest<{ Body: ApiRequest<CreateTariffBody> }>,
    reply: FastifyReply
) {
    const request_id = crypto.randomUUID();
    const service = new TariffsService(request.server.db);
    const tariff = await service.create(request.body.request_body, request.user);
    return reply.status(201).send({ message: 'Created', request_id, data: tariff });
}

export async function updateTariff(
    request: FastifyRequest<{ Params: { id: number }; Body: ApiRequest<UpdateTariffBody> }>,
    reply: FastifyReply
) {
    const request_id = crypto.randomUUID();
    const service = new TariffsService(request.server.db);
    const tariff = await service.update(request.params.id, request.body.request_body, request.user);
    return reply.send({ message: 'OK', request_id, data: tariff });
}

export async function deleteTariff(
    request: FastifyRequest<{ Params: { id: number } }>,
    reply: FastifyReply
) {
    const request_id = crypto.randomUUID();
    const service = new TariffsService(request.server.db);
    await service.delete(request.params.id, request.user);
    return reply.send({ message: 'Deleted', request_id, data: {} });
}