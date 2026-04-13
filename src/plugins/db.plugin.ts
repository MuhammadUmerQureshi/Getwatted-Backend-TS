import fp from 'fastify-plugin';
import { FastifyInstance } from 'fastify';
import { pool } from '../database/pool.js';

async function dbPlugin(fastify: FastifyInstance): Promise<void> {
  fastify.decorate('db', pool);

  fastify.addHook('onClose', async () => {
    await pool.end();
  });
}

export default fp(dbPlugin, { name: 'db-plugin' });
