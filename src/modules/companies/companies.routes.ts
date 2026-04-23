import type { FastifyInstance } from 'fastify';
import {
    listCompanies,
    getCompanyById,
    createCompany,
    updateCompany,
    deleteCompany,
} from './companies.controller.js';
import {
    listCompaniesSchema,
    getCompanyByIdSchema,
    createCompanySchema,
    updateCompanySchema,
    deleteCompanySchema,
} from './companies.schema.js';
import { requirePermission } from '../../plugins/auth.plugin.js';

export async function companiesRoutes(fastify: FastifyInstance) {
    fastify.route({
        method: 'GET',
        url: '/',
        schema: listCompaniesSchema,
        preHandler: [requirePermission('company:read')],
        handler: listCompanies,
    });

    fastify.route({
        method: 'GET',
        url: '/:id',
        schema: getCompanyByIdSchema,
        preHandler: [requirePermission('company:read')],
        handler: getCompanyById,
    });

    fastify.route({
        method: 'POST',
        url: '/',
        schema: createCompanySchema,
        preHandler: [requirePermission('company:create')],
        handler: createCompany,
    });

    fastify.route({
        method: 'PUT',
        url: '/:id',
        schema: updateCompanySchema,
        preHandler: [requirePermission('company:update')],
        handler: updateCompany,
    });

    fastify.route({
        method: 'DELETE',
        url: '/:id',
        schema: deleteCompanySchema,
        preHandler: [requirePermission('company:delete')],
        handler: deleteCompany,
    });
}
