import fp from 'fastify-plugin';
import type { FastifyInstance } from 'fastify';
import { pool } from '../database/pool.js';

async function dbPlugin(fastify: FastifyInstance) {
    fastify.decorate('db', pool);
}

export default fp(dbPlugin);
