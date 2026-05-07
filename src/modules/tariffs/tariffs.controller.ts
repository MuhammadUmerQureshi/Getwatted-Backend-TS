/**
 * HTTP controllers for the tariffs module.
 *
 * @remarks
 * Controllers are the thin glue between Fastify and the service layer:
 * they parse the validated request, delegate business logic to
 * {@link ../tariffs.service.js | TariffsService}, and shape the
 * outgoing response envelope. No I/O, validation, or domain logic
 * belongs here.
 *
 * Each handler instantiates a fresh {@link TariffsService} per request
 * using `request.server.db`, and either reuses the client-supplied
 * `request_id` (for POST/PUT) or generates a fresh one for cross-log
 * correlation.
 *
 * @packageDocumentation
 */

import type { FastifyRequest, FastifyReply } from 'fastify';
import { TariffsService } from './tariffs.service.js';
import type { ApiRequest } from '../../types/api.types.js';
import type { CreateTariff, UpdateTariff } from './tariffs.types.js';

/**
 * Handle `GET /tariffs`.
 *
 * @param request - Fastify request. The authenticated user is read from
 *                  `request.user`, populated by the global authenticate hook.
 * @param reply - Fastify reply used to emit the JSON response.
 * @returns The sent reply with shape `{ message, request_id, data: Tariff[] }`.
 *
 * @remarks
 * Tenant scoping is applied inside
 * {@link ../tariffs.service.js | TariffsService.getAll}: `super_admin`
 * sees all tariffs; everyone else sees only their own company's.
 */
export async function listTariffs(request: FastifyRequest, reply: FastifyReply) {
    const request_id = crypto.randomUUID();
    const service = new TariffsService(request.server.db);
    const tariffs = await service.getAll(request.user);
    return reply.send({ message: 'OK', request_id, data: tariffs });
}

/**
 * Handle `GET /tariffs/:id`.
 *
 * @param request - Fastify request. `request.params.id` is coerced to
 *                  `number` by the schema's `idParam`.
 * @param reply - Fastify reply used to emit the JSON response.
 * @returns The sent reply with shape `{ message, request_id, data: Tariff }`.
 *
 * @throws {@link ForbiddenError} Propagated from the service when the
 *         caller is scoped to a different tenant.
 * @throws {@link NotFoundError} Propagated from the service when no row exists.
 */
export async function getTariffById(
    request: FastifyRequest<{ Params: { id: number } }>,
    reply: FastifyReply
) {
    const request_id = crypto.randomUUID();
    const service = new TariffsService(request.server.db);
    const tariff = await service.getById(request.params.id, request.user);
    return reply.send({ message: 'OK', request_id, data: tariff });
}

/**
 * Handle `POST /tariffs`.
 *
 * @param request - Fastify request whose body is the standard
 *                  {@link ApiRequest} envelope wrapping a
 *                  {@link CreateTariff}. Schema validation has already
 *                  enforced that `request_body.tariffs_name` is present
 *                  and non-empty.
 * @param reply - Fastify reply used to emit the JSON response.
 * @returns The sent reply with status `201` and shape
 *          `{ message: 'Created', request_id, data: Tariff }`.
 *
 * @throws {@link BadRequestError} Propagated from the service when
 *         `super_admin` omits `tariffs_company_id`.
 * @throws {@link ConflictError} Propagated from the service on
 *         unique- or foreign-key violations.
 */
export async function createTariff(
    request: FastifyRequest<{ Body: ApiRequest<CreateTariff> }>,
    reply: FastifyReply
) {
    const request_id = request.body.request_id ?? crypto.randomUUID();
    const service = new TariffsService(request.server.db);
    const tariff = await service.create(request.body.request_body, request.user);
    return reply.status(201).send({ message: 'Created', request_id, data: tariff });
}

/**
 * Handle `PUT /tariffs/:id`.
 *
 * @param request - Fastify request with the tariff id in `params` and the
 *                  partial update payload nested under `body.request_body`.
 * @param reply - Fastify reply used to emit the JSON response.
 * @returns The sent reply with shape `{ message, request_id, data: Tariff }`.
 *
 * @throws {@link ForbiddenError} Propagated from the service when the
 *         caller is scoped to a different tenant.
 * @throws {@link NotFoundError} Propagated from the service when no row exists.
 * @throws {@link ConflictError} Propagated from the service when the new
 *         name collides with another tariff in the same company.
 */
export async function updateTariff(
    request: FastifyRequest<{ Params: { id: number }; Body: ApiRequest<UpdateTariff> }>,
    reply: FastifyReply
) {
    const request_id = request.body.request_id ?? crypto.randomUUID();
    const service = new TariffsService(request.server.db);
    const tariff = await service.update(request.params.id, request.body.request_body, request.user);
    return reply.send({ message: 'OK', request_id, data: tariff });
}

/**
 * Handle `DELETE /tariffs/:id`.
 *
 * @param request - Fastify request with the tariff id in `params`.
 * @param reply - Fastify reply used to emit the JSON response.
 * @returns The sent reply with shape `{ message: 'Deleted', request_id, data: {} }`.
 *
 * @throws {@link ForbiddenError} Propagated from the service when the
 *         caller is scoped to a different tenant.
 * @throws {@link NotFoundError} Propagated from the service when no row exists.
 * @throws {@link ConflictError} Propagated from the service when the
 *         tariff has dependent rows that block deletion.
 */
export async function deleteTariff(
    request: FastifyRequest<{ Params: { id: number } }>,
    reply: FastifyReply
) {
    const request_id = crypto.randomUUID();
    const service = new TariffsService(request.server.db);
    await service.delete(request.params.id, request.user);
    return reply.send({ message: 'Deleted', request_id, data: {} });
}