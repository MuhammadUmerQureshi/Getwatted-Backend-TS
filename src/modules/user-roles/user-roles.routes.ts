import { FastifyInstance } from 'fastify';
import { pool } from '../../database/pool.js';
import { UserRoleRepository } from './user-roles.repository.js';
import { UserRoleService } from './user-roles.service.js';
import { UserRoleController } from './user-roles.controller.js';
import {
  listUserRolesSchema,
  getUserRoleSchema,
  createUserRoleSchema,
  updateUserRoleSchema,
  deleteUserRoleSchema,
} from './user-roles.schema.js';

export async function userRolesRoutes(fastify: FastifyInstance): Promise<void> {
  const controller = new UserRoleController(
    new UserRoleService(new UserRoleRepository(pool)),
  );

  const { verifyToken, requirePermission, superAdminOnly } = fastify;

  fastify.get('/', {
    schema: listUserRolesSchema,
    preHandler: [verifyToken, requirePermission('user_role:read')],
    handler: controller.list.bind(controller),
  });

  fastify.get('/:id', {
    schema: getUserRoleSchema,
    preHandler: [verifyToken, requirePermission('user_role:read')],
    handler: controller.getOne.bind(controller),
  });

  fastify.post('/', {
    schema: createUserRoleSchema,
    preHandler: [verifyToken, superAdminOnly],
    handler: controller.create.bind(controller),
  });

  fastify.patch('/:id', {
    schema: updateUserRoleSchema,
    preHandler: [verifyToken, superAdminOnly],
    handler: controller.update.bind(controller),
  });

  fastify.delete('/:id', {
    schema: deleteUserRoleSchema,
    preHandler: [verifyToken, superAdminOnly],
    handler: controller.delete.bind(controller),
  });
}
