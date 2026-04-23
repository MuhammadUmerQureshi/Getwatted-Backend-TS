import type { Pool } from 'pg';
import type { JwtPayload } from './jwt.types.js';

declare module 'fastify' {
    interface FastifyInstance {
        db: Pool;
    }
    interface FastifyRequest {
        user: JwtPayload;
    }
}
