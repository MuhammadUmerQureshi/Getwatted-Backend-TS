import type { FastifyInstance } from 'fastify';
import {
    listUserRoles,
    getUserRoleById,
    createUserRole,
    updateUserRole,
    deleteUserRole,
} from './user-roles.controller.js';
import {
    listUserRolesSchema,
    getUserRoleByIdSchema,
    createUserRoleSchema,
    updateUserRoleSchema,
    deleteUserRoleSchema,
} from './user-roles.schema.js';
import { requireRole } from '../../plugins/auth.plugin.js';

export async function userRolesRoutes(fastify: FastifyInstance) {
    fastify.route({
        method: 'GET',
        url: '/',
        schema: listUserRolesSchema,
        preHandler: [requireRole('super_admin')],
        handler: listUserRoles,
    });

    fastify.route({
        method: 'GET',
        url: '/:id',
        schema: getUserRoleByIdSchema,
        preHandler: [requireRole('super_admin')],
        handler: getUserRoleById,
    });

    fastify.route({
        method: 'POST',
        url: '/',
        schema: createUserRoleSchema,
        preHandler: [requireRole('super_admin')],
        handler: createUserRole,
    });

    fastify.route({
        method: 'PUT',
        url: '/:id',
        schema: updateUserRoleSchema,
        preHandler: [requireRole('super_admin')],
        handler: updateUserRole,
    });

    fastify.route({
        method: 'DELETE',
        url: '/:id',
        schema: deleteUserRoleSchema,
        preHandler: [requireRole('super_admin')],
        handler: deleteUserRole,
    });
}