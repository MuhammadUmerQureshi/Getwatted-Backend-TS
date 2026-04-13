import { FastifyRequest, FastifyReply } from 'fastify';
import { UserService } from './users.service.js';
import { CreateUserBody, UpdateUserBody } from './users.types.js';

export class UserController {
  constructor(private readonly service: UserService) {}

  async list(req: FastifyRequest, reply: FastifyReply): Promise<void> {
    const users = await this.service.list(req.user);
    reply.send(users);
  }

  async getOne(
    req: FastifyRequest<{ Params: { id: string } }>,
    reply: FastifyReply,
  ): Promise<void> {
    const user = await this.service.getOne(req.params.id, req.user);
    reply.send(user);
  }

  async create(
    req: FastifyRequest<{ Body: CreateUserBody }>,
    reply: FastifyReply,
  ): Promise<void> {
    const user = await this.service.create(req.body, req.user);
    reply.status(201).send(user);
  }

  async update(
    req: FastifyRequest<{ Params: { id: string }; Body: UpdateUserBody }>,
    reply: FastifyReply,
  ): Promise<void> {
    const user = await this.service.update(req.params.id, req.body, req.user);
    reply.send(user);
  }

  async delete(
    req: FastifyRequest<{ Params: { id: string } }>,
    reply: FastifyReply,
  ): Promise<void> {
    await this.service.delete(req.params.id, req.user);
    reply.status(204).send();
  }
}
