import type { FastifyInstance } from 'fastify';
import { loginHandler } from './auth.controller.js';
import { loginSchema } from './auth.schema.js';

export async function authRoutes(fastify: FastifyInstance) {
    fastify.route({
        method: 'POST',
        url: '/login',
        schema: loginSchema,
        handler: loginHandler,
    });
}