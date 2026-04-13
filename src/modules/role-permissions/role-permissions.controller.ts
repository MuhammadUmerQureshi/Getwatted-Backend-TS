import { FastifyRequest, FastifyReply } from 'fastify';
import { RolePermissionService } from './role-permissions.service.js';
import { CreateRolePermissionBody } from './role-permissions.types.js';

export class RolePermissionController {
  constructor(private readonly service: RolePermissionService) {}

  async list(_req: FastifyRequest, reply: FastifyReply): Promise<void> {
    reply.send(await this.service.list());
  }

  async create(
    req: FastifyRequest<{ Body: CreateRolePermissionBody }>,
    reply: FastifyReply,
  ): Promise<void> {
    reply.status(201).send(await this.service.create(req.body));
  }

  async delete(
    req: FastifyRequest<{ Params: { id: string } }>,
    reply: FastifyReply,
  ): Promise<void> {
    await this.service.delete(Number(req.params.id));
    reply.status(204).send();
  }
}
