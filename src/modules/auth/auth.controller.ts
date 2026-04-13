import { FastifyRequest, FastifyReply } from 'fastify';
import { AuthService } from './auth.service.js';
import { LoginBody } from './auth.types.js';

export class AuthController {
  constructor(private readonly service: AuthService) {}

  async login(req: FastifyRequest<{ Body: LoginBody }>, reply: FastifyReply): Promise<void> {
    const token = await this.service.login(req.body.email, req.body.password);
    reply.send(token);
  }
}
