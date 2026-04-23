import type { FastifyRequest, FastifyReply } from 'fastify';
import { login } from './auth.service.js';
import type { LoginBody } from './auth.types.js';

export async function loginHandler(
    request: FastifyRequest<{ Body: LoginBody }>,
    reply: FastifyReply
) {
    const request_id = crypto.randomUUID();
    const tokens = await login(request.body);
    return reply.send({ message: 'OK', request_id, data: tokens });
}