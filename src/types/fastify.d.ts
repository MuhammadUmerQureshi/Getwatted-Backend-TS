import { Pool } from 'pg';
import { CsmsJwtPayload } from './jwt.types.js';
import { FastifyRequest, FastifyReply } from 'fastify';

declare module 'fastify' {
  interface FastifyInstance {
    db: Pool;
    verifyToken: (request: FastifyRequest, reply: FastifyReply) => Promise<void>;
    requirePermission: (
      key: string,
    ) => (request: FastifyRequest, reply: FastifyReply) => Promise<void>;
    superAdminOnly: (request: FastifyRequest, reply: FastifyReply) => Promise<void>;
  }

  interface FastifyRequest {
    user: CsmsJwtPayload;
  }
}
