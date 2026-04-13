import { FastifyInstance } from 'fastify';
import { pool } from '../../database/pool.js';
import { RolePermissionRepository } from './role-permissions.repository.js';
import { RolePermissionService } from './role-permissions.service.js';
import { RolePermissionController } from './role-permissions.controller.js';
import {
  listRolePermissionsSchema,
  createRolePermissionSchema,
  deleteRolePermissionSchema,
} from './role-permissions.schema.js';

export async function rolePermissionsRoutes(fastify: FastifyInstance): Promise<void> {
  const controller = new RolePermissionController(
    new RolePermissionService(new RolePermissionRepository(pool)),
  );

  const { verifyToken, superAdminOnly } = fastify;

  fastify.get('/', {
    schema: listRolePermissionsSchema,
    preHandler: [verifyToken, superAdminOnly],
    handler: controller.list.bind(controller),
  });

  fastify.post('/', {
    schema: createRolePermissionSchema,
    preHandler: [verifyToken, superAdminOnly],
    handler: controller.create.bind(controller),
  });

  fastify.delete('/:id', {
    schema: deleteRolePermissionSchema,
    preHandler: [verifyToken, superAdminOnly],
    handler: controller.delete.bind(controller),
  });
}
