/**
 * HTTP controllers for the charging-sessions module.
 *
 * @remarks
 * Handlers delegate to {@link ../charging-sessions.service.js | ChargingSessionsService};
 * tenant scoping (including the async driver branch) lives there.
 *
 * @packageDocumentation
 */

import type { FastifyRequest, FastifyReply } from 'fastify';
import { ChargingSessionsService } from './charging-sessions.service.js';
import type { ApiRequest } from '../../types/api.types.js';
import type { CreateChargingSession, UpdateChargingSession } from './charging-sessions.types.js';

/**
 * Handle `GET /charging-sessions`.
 */
export async function listChargingSessions(request: FastifyRequest, reply: FastifyReply) {
    const request_id = crypto.randomUUID();
    const service = new ChargingSessionsService(request.server.db);
    const sessions = await service.getAll(request.user);
    return reply.send({ message: 'OK', request_id, data: sessions });
}

/**
 * Handle `GET /charging-sessions/:id`.
 */
export async function getChargingSessionById(
    request: FastifyRequest<{ Params: { id: number } }>,
    reply: FastifyReply
) {
    const request_id = crypto.randomUUID();
    const service = new ChargingSessionsService(request.server.db);
    const session = await service.getById(request.params.id, request.user);
    return reply.send({ message: 'OK', request_id, data: session });
}

/**
 * Handle `POST /charging-sessions`.
 */
export async function createChargingSession(
    request: FastifyRequest<{ Body: ApiRequest<CreateChargingSession> }>,
    reply: FastifyReply
) {
    const request_id = request.body.request_id ?? crypto.randomUUID();
    const service = new ChargingSessionsService(request.server.db);
    const session = await service.create(request.body.request_body, request.user);
    return reply.status(201).send({ message: 'Created', request_id, data: session });
}

/**
 * Handle `PUT /charging-sessions/:id`.
 *
 * @remarks
 * Billing-output fields supplied by non-super-admin callers are
 * silently stripped by the service.
 */
export async function updateChargingSession(
    request: FastifyRequest<{ Params: { id: number }; Body: ApiRequest<UpdateChargingSession> }>,
    reply: FastifyReply
) {
    const request_id = request.body.request_id ?? crypto.randomUUID();
    const service = new ChargingSessionsService(request.server.db);
    const session = await service.update(request.params.id, request.body.request_body, request.user);
    return reply.send({ message: 'OK', request_id, data: session });
}

/**
 * Handle `DELETE /charging-sessions/:id`.
 */
export async function deleteChargingSession(
    request: FastifyRequest<{ Params: { id: number } }>,
    reply: FastifyReply
) {
    const request_id = crypto.randomUUID();
    const service = new ChargingSessionsService(request.server.db);
    await service.delete(request.params.id, request.user);
    return reply.send({ message: 'Deleted', request_id, data: {} });
}
