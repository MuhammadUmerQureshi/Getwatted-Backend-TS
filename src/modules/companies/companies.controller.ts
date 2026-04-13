import { FastifyRequest, FastifyReply } from 'fastify';
import { CompanyService } from './companies.service.js';
import { CreateCompanyBody, UpdateCompanyBody } from './companies.types.js';

export class CompanyController {
  constructor(private readonly service: CompanyService) {}

  async list(req: FastifyRequest, reply: FastifyReply): Promise<void> {
    const companies = await this.service.list(req.user);
    reply.send(companies);
  }

  async getOne(
    req: FastifyRequest<{ Params: { id: string } }>,
    reply: FastifyReply,
  ): Promise<void> {
    const company = await this.service.getOne(Number(req.params.id), req.user);
    reply.send(company);
  }

  async create(
    req: FastifyRequest<{ Body: CreateCompanyBody }>,
    reply: FastifyReply,
  ): Promise<void> {
    const company = await this.service.create(req.body, req.user);
    reply.status(201).send(company);
  }

  async update(
    req: FastifyRequest<{ Params: { id: string }; Body: UpdateCompanyBody }>,
    reply: FastifyReply,
  ): Promise<void> {
    const company = await this.service.update(Number(req.params.id), req.body, req.user);
    reply.send(company);
  }

  async delete(
    req: FastifyRequest<{ Params: { id: string } }>,
    reply: FastifyReply,
  ): Promise<void> {
    await this.service.delete(Number(req.params.id), req.user);
    reply.status(204).send();
  }
}
