import { FastifyInstance } from 'fastify';
import { pool } from '../../database/pool.js';
import { PermissionRepository } from './permissions.repository.js';
import { PermissionService } from './permissions.service.js';
import { PermissionController } from './permissions.controller.js';
import {
  listPermissionsSchema,
  getPermissionSchema,
  createPermissionSchema,
  updatePermissionSchema,
  deletePermissionSchema,
} from './permissions.schema.js';

export async function permissionsRoutes(fastify: FastifyInstance): Promise<void> {
  const controller = new PermissionController(
    new PermissionService(new PermissionRepository(pool)),
  );

  const { verifyToken, superAdminOnly } = fastify;

  fastify.get('/', {
    schema: listPermissionsSchema,
    preHandler: [verifyToken, superAdminOnly],
    handler: controller.list.bind(controller),
  });

  fastify.get('/:id', {
    schema: getPermissionSchema,
    preHandler: [verifyToken, superAdminOnly],
    handler: controller.getOne.bind(controller),
  });

  fastify.post('/', {
    schema: createPermissionSchema,
    preHandler: [verifyToken, superAdminOnly],
    handler: controller.create.bind(controller),
  });

  fastify.patch('/:id', {
    schema: updatePermissionSchema,
    preHandler: [verifyToken, superAdminOnly],
    handler: controller.update.bind(controller),
  });

  fastify.delete('/:id', {
    schema: deletePermissionSchema,
    preHandler: [verifyToken, superAdminOnly],
    handler: controller.delete.bind(controller),
  });
}
