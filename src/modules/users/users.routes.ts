import type { FastifyInstance } from 'fastify';
import {
    listUsers,
    getUserById,
    createUser,
    updateUser,
    deleteUser,
} from './users.controller.js';
import {
    listUsersSchema,
    getUserByIdSchema,
    createUserSchema,
    updateUserSchema,
    deleteUserSchema,
} from './users.schema.js';
import { requirePermission } from '../../plugins/auth.plugin.js';

export async function usersRoutes(fastify: FastifyInstance) {
    fastify.route({
        method: 'GET',
        url: '/',
        schema: listUsersSchema,
        preHandler: [requirePermission('user:read')],
        handler: listUsers,
    });

    fastify.route({
        method: 'GET',
        url: '/:id',
        schema: getUserByIdSchema,
        preHandler: [requirePermission('user:read')],
        handler: getUserById,
    });

    fastify.route({
        method: 'POST',
        url: '/',
        schema: createUserSchema,
        preHandler: [requirePermission('user:create')],
        handler: createUser,
    });

    fastify.route({
        method: 'PUT',
        url: '/:id',
        schema: updateUserSchema,
        preHandler: [requirePermission('user:update')],
        handler: updateUser,
    });

    fastify.route({
        method: 'DELETE',
        url: '/:id',
        schema: deleteUserSchema,
        preHandler: [requirePermission('user:delete')],
        handler: deleteUser,
    });
}