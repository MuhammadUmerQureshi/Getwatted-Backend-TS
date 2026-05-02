import fp from 'fastify-plugin';
import type { FastifyInstance } from 'fastify';
import { pool } from '../database/pool.js';

async function dbPlugin(fastify: FastifyInstance) {
    fastify.decorate('db', pool);

    fastify.addHook('onClose', async () => {
        await pool.end();
    });
}

export default fp(dbPlugin);
