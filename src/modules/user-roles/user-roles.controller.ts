import { FastifyRequest, FastifyReply } from 'fastify';
import { UserRoleService } from './user-roles.service.js';
import { CreateUserRoleBody, UpdateUserRoleBody } from './user-roles.types.js';

export class UserRoleController {
  constructor(private readonly service: UserRoleService) {}

  async list(_req: FastifyRequest, reply: FastifyReply): Promise<void> {
    reply.send(await this.service.list());
  }

  async getOne(
    req: FastifyRequest<{ Params: { id: string } }>,
    reply: FastifyReply,
  ): Promise<void> {
    reply.send(await this.service.getOne(Number(req.params.id)));
  }

  async create(
    req: FastifyRequest<{ Body: CreateUserRoleBody }>,
    reply: FastifyReply,
  ): Promise<void> {
    reply.status(201).send(await this.service.create(req.body));
  }

  async update(
    req: FastifyRequest<{ Params: { id: string }; Body: UpdateUserRoleBody }>,
    reply: FastifyReply,
  ): Promise<void> {
    reply.send(await this.service.update(Number(req.params.id), req.body));
  }

  async delete(
    req: FastifyRequest<{ Params: { id: string } }>,
    reply: FastifyReply,
  ): Promise<void> {
    await this.service.delete(Number(req.params.id));
    reply.status(204).send();
  }
}
