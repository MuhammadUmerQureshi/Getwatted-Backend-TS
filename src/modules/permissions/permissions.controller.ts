import { FastifyRequest, FastifyReply } from 'fastify';
import { PermissionService } from './permissions.service.js';
import { CreatePermissionBody, UpdatePermissionBody } from './permissions.types.js';

export class PermissionController {
  constructor(private readonly service: PermissionService) {}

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
    req: FastifyRequest<{ Body: CreatePermissionBody }>,
    reply: FastifyReply,
  ): Promise<void> {
    reply.status(201).send(await this.service.create(req.body));
  }

  async update(
    req: FastifyRequest<{ Params: { id: string }; Body: UpdatePermissionBody }>,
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
