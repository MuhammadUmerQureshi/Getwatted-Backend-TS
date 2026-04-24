/**
 * HTTP controllers for the authentication module.
 *
 * @remarks
 * Controllers are the thin glue between Fastify and the service layer:
 * they parse the validated request, delegate business logic to
 * {@link ../auth.service.js | auth.service}, and shape the outgoing
 * response envelope. No I/O or domain logic belongs here.
 *
 * @packageDocumentation
 */

import type { FastifyRequest, FastifyReply } from 'fastify';
import { login } from './auth.service.js';
import type { LoginBody } from './auth.types.js';

/**
 * Handle `POST /auth/login`.
 *
 * @param request - Fastify request whose body is a validated {@link LoginBody}.
 * Schema-level validation has already run, so `request.body.email` and
 * `request.body.password` are guaranteed to be present and well-formed.
 * @param reply - Fastify reply used to emit the JSON response.
 * @returns The sent reply with shape `{ message, request_id, data: TokenResponse }`.
 *
 * @remarks
 * Generates a fresh `request_id` per call for correlation across logs
 * and responses, then delegates credential exchange to {@link login}.
 * Any failure raised by the service layer (bad credentials, upstream
 * outage) propagates to the global error handler registered in
 * {@link ../../main.js | main.ts}.
 *
 * @throws {@link UnauthorizedError} Propagated from {@link login} when Keycloak rejects the credentials.
 * @throws {@link InternalServerError} Propagated from {@link login} when Keycloak is unreachable.
 */
export async function loginHandler(
    request: FastifyRequest<{ Body: LoginBody }>,
    reply: FastifyReply
) {
    const request_id = crypto.randomUUID();
    const tokens = await login(request.body);
    return reply.send({ message: 'OK', request_id, data: tokens });
}