import { FastifyInstance } from 'fastify';
import { pool } from '../../database/pool.js';
import { CompanyRepository } from './companies.repository.js';
import { CompanyService } from './companies.service.js';
import { CompanyController } from './companies.controller.js';
import {
  listCompaniesSchema,
  getCompanySchema,
  createCompanySchema,
  updateCompanySchema,
  deleteCompanySchema,
} from './companies.schema.js';

export async function companiesRoutes(fastify: FastifyInstance): Promise<void> {
  const controller = new CompanyController(
    new CompanyService(new CompanyRepository(pool)),
  );

  const { verifyToken, requirePermission } = fastify;

  fastify.get('/', {
    schema: listCompaniesSchema,
    preHandler: [verifyToken, requirePermission('company:read')],
    handler: controller.list.bind(controller),
  });

  fastify.get('/:id', {
    schema: getCompanySchema,
    preHandler: [verifyToken, requirePermission('company:read')],
    handler: controller.getOne.bind(controller),
  });

  fastify.post('/', {
    schema: createCompanySchema,
    preHandler: [verifyToken, requirePermission('company:create')],
    handler: controller.create.bind(controller),
  });

  fastify.patch('/:id', {
    schema: updateCompanySchema,
    preHandler: [verifyToken, requirePermission('company:update')],
    handler: controller.update.bind(controller),
  });

  fastify.delete('/:id', {
    schema: deleteCompanySchema,
    preHandler: [verifyToken, requirePermission('company:delete')],
    handler: controller.delete.bind(controller),
  });
}
