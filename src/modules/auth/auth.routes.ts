import { FastifyInstance } from 'fastify';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { loginSchema } from './auth.schema.js';
import { LoginBody } from './auth.types.js';

export async function authRoutes(fastify: FastifyInstance): Promise<void> {
  const controller = new AuthController(new AuthService());

  fastify.post<{ Body: LoginBody }>('/login', {
    schema: loginSchema,
    handler: controller.login.bind(controller),
  });
}
