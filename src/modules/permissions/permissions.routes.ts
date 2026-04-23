import type { FastifyInstance } from 'fastify';
import {
    listPermissions,
    getPermissionById,
    createPermission,
    updatePermission,
    deletePermission,
} from './permissions.controller.js';
import {
    listPermissionsSchema,
    getPermissionByIdSchema,
    createPermissionSchema,
    updatePermissionSchema,
    deletePermissionSchema,
} from './permissions.schema.js';
import { requireRole } from '../../plugins/auth.plugin.js';

export async function permissionsRoutes(fastify: FastifyInstance) {
    fastify.route({
        method: 'GET',
        url: '/',
        schema: listPermissionsSchema,
        preHandler: [requireRole('super_admin')],
        handler: listPermissions,
    });

    fastify.route({
        method: 'GET',
        url: '/:id',
        schema: getPermissionByIdSchema,
        preHandler: [requireRole('super_admin')],
        handler: getPermissionById,
    });

    fastify.route({
        method: 'POST',
        url: '/',
        schema: createPermissionSchema,
        preHandler: [requireRole('super_admin')],
        handler: createPermission,
    });

    fastify.route({
        method: 'PUT',
        url: '/:id',
        schema: updatePermissionSchema,
        preHandler: [requireRole('super_admin')],
        handler: updatePermission,
    });

    fastify.route({
        method: 'DELETE',
        url: '/:id',
        schema: deletePermissionSchema,
        preHandler: [requireRole('super_admin')],
        handler: deletePermission,
    });
}