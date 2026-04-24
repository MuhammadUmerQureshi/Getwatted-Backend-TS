import fp from 'fastify-plugin';
import type { FastifyInstance, FastifyError } from 'fastify';
import { HttpError } from '../errors/http-errors.js';

async function errorHandlerPlugin(fastify: FastifyInstance) {
    fastify.setErrorHandler((error: FastifyError, request, reply) => {
        if (error instanceof HttpError) {
            return reply.status(error.statusCode).send({
                message: error.message,
                request_id: null,
                data: {}
            });
        }

        if (error.validation) {
            return reply.status(error.statusCode ?? 400).send({
                message: error.message,
                request_id: null,
                data: {}
            });
        }

        request.log.error({ err: error }, 'Unhandled error');
        return reply.status(500).send({
            message: 'Internal Server Error',
            request_id: null,
            data: {}
        });
    });
}

export default fp(errorHandlerPlugin);
