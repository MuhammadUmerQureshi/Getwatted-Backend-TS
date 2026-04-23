import type { FastifyInstance } from 'fastify';
import {
    listRolePermissions,
    getRolePermissionById,
    createRolePermission,
    deleteRolePermission,
} from './role-permissions.controller.js';
import {
    listRolePermissionsSchema,
    getRolePermissionByIdSchema,
    createRolePermissionSchema,
    deleteRolePermissionSchema,
} from './role-permissions.schema.js';
import { requireRole } from '../../plugins/auth.plugin.js';

export async function rolePermissionsRoutes(fastify: FastifyInstance) {
    fastify.route({
        method: 'GET',
        url: '/',
        schema: listRolePermissionsSchema,
        preHandler: [requireRole('super_admin')],
        handler: listRolePermissions,
    });

    fastify.route({
        method: 'GET',
        url: '/:id',
        schema: getRolePermissionByIdSchema,
        preHandler: [requireRole('super_admin')],
        handler: getRolePermissionById,
    });

    fastify.route({
        method: 'POST',
        url: '/',
        schema: createRolePermissionSchema,
        preHandler: [requireRole('super_admin')],
        handler: createRolePermission,
    });

    fastify.route({
        method: 'DELETE',
        url: '/:id',
        schema: deleteRolePermissionSchema,
        preHandler: [requireRole('super_admin')],
        handler: deleteRolePermission,
    });
}
