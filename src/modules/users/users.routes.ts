import { FastifyInstance } from 'fastify';
import { pool } from '../../database/pool.js';
import { keycloakAdmin } from '../../keycloak/keycloak-admin.service.js';
import { UserRepository } from './users.repository.js';
import { UserService } from './users.service.js';
import { UserController } from './users.controller.js';
import {
  listUsersSchema,
  getUserSchema,
  createUserSchema,
  updateUserSchema,
  deleteUserSchema,
} from './users.schema.js';

export async function usersRoutes(fastify: FastifyInstance): Promise<void> {
  const controller = new UserController(
    new UserService(new UserRepository(pool), keycloakAdmin, pool),
  );

  const { verifyToken, requirePermission } = fastify;

  fastify.get('/', {
    schema: listUsersSchema,
    preHandler: [verifyToken, requirePermission('user:read')],
    handler: controller.list.bind(controller),
  });

  fastify.get('/:id', {
    schema: getUserSchema,
    preHandler: [verifyToken, requirePermission('user:read')],
    handler: controller.getOne.bind(controller),
  });

  fastify.post('/', {
    schema: createUserSchema,
    preHandler: [verifyToken, requirePermission('user:create')],
    handler: controller.create.bind(controller),
  });

  fastify.patch('/:id', {
    schema: updateUserSchema,
    preHandler: [verifyToken, requirePermission('user:update')],
    handler: controller.update.bind(controller),
  });

  fastify.delete('/:id', {
    schema: deleteUserSchema,
    preHandler: [verifyToken, requirePermission('user:delete')],
    handler: controller.delete.bind(controller),
  });
}
