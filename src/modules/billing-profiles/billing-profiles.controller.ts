/**
 * HTTP controllers for the billing-profiles module.
 *
 * @remarks
 * Controllers are the thin glue between Fastify and the service layer:
 * they parse the validated request, delegate business logic to
 * {@link ../billing-profiles.service.js | BillingProfilesService}, and
 * shape the outgoing response envelope. No I/O, validation, or domain
 * logic belongs here.
 *
 * Each handler instantiates a fresh {@link BillingProfilesService} per
 * request using `request.server.db` and generates a fresh
 * `request_id` for cross-log correlation. There are no POST/PUT
 * handlers in this module — billing profiles are auto-created on first
 * payment-method use, not by client requests — so the
 * `request.body.request_id ?? crypto.randomUUID()` pattern used in
 * other controllers is not needed here.
 *
 * @packageDocumentation
 */

import type { FastifyRequest, FastifyReply } from 'fastify';
import { BillingProfilesService } from './billing-profiles.service.js';

/**
 * Handle `GET /billing-profiles`.
 *
 * @param request - Fastify request. `request.user` is populated by the
 *                  authenticate hook on the parent scope.
 * @param reply - Fastify reply used to emit the JSON response.
 * @returns The sent reply with shape `{ message, request_id, data: BillingProfile[] }`.
 *
 * @remarks
 * The service applies tenant scoping based on `request.user`:
 * super-admins see every profile; everyone else sees their own
 * tenant only.
 */
export async function listBillingProfiles(request: FastifyRequest, reply: FastifyReply) {
    const request_id = crypto.randomUUID();
    const service = new BillingProfilesService(request.server.db);
    const data = await service.getAll(request.user);
    return reply.send({ message: 'OK', request_id, data });
}

/**
 * Handle `GET /billing-profiles/:id`.
 *
 * @param request - Fastify request. `request.params.id` is coerced to
 *                  `number` by the schema's `idParam`.
 * @param reply - Fastify reply used to emit the JSON response.
 * @returns The sent reply with shape `{ message, request_id, data: BillingProfile }`.
 *
 * @throws {@link NotFoundError} Propagated from the service when no
 *         row exists or the row is soft-deleted.
 * @throws {@link ForbiddenError} Propagated from the service when the
 *         caller is not a super-admin and the profile belongs to
 *         another tenant.
 */
export async function getBillingProfileById(
    request: FastifyRequest<{ Params: { id: number } }>,
    reply: FastifyReply
) {
    const request_id = crypto.randomUUID();
    const service = new BillingProfilesService(request.server.db);
    const data = await service.getById(request.params.id, request.user);
    return reply.send({ message: 'OK', request_id, data });
}

/**
 * Handle `DELETE /billing-profiles/:id`.
 *
 * @param request - Fastify request with the profile id in `params`.
 * @param reply - Fastify reply used to emit the JSON response.
 * @returns The sent reply with shape `{ message: 'Deleted', request_id, data: {} }`.
 *
 * @throws {@link NotFoundError} Propagated from the service when no
 *         row exists or the row is already soft-deleted.
 * @throws {@link ForbiddenError} Propagated from the service when the
 *         caller is not a super-admin and the profile belongs to
 *         another tenant.
 * @throws {@link ConflictError} Propagated from the service when the
 *         profile still has at least one non-deleted payment method
 *         attached.
 */
export async function deleteBillingProfile(
    request: FastifyRequest<{ Params: { id: number } }>,
    reply: FastifyReply
) {
    const request_id = crypto.randomUUID();
    const service = new BillingProfilesService(request.server.db);
    await service.delete(request.params.id, request.user);
    return reply.send({ message: 'Deleted', request_id, data: {} });
}
