/**
 * Route registration for the companies module.
 *
 * @remarks
 * Wired into the root application at the `/companies` prefix from inside
 * the authenticated route scope in {@link ../../main.js | main.ts}.
 * Because the parent scope already attaches the `authenticate` `onRequest`
 * hook, every route here can assume `request.user` is populated with a
 * valid {@link JwtPayload}.
 *
 * Each write or read route additionally declares its own permission
 * requirement via the {@link requirePermission} `preHandler`, so
 * authorization is co-located with the route definition.
 *
 * @packageDocumentation
 */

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

/**
 * Register the companies routes on a Fastify instance.
 *
 * @param fastify - The Fastify instance (or encapsulated scope) these
 * routes attach to. `main.ts` passes a scope prefixed with `/companies`,
 * so the URLs declared below are reachable as `/companies/...`.
 *
 * @remarks
 * Endpoint summary:
 *
 * | Method   | Path     | Permission        | Handler                 | Schema                    |
 * | -------- | -------- | ----------------- | ----------------------- | ------------------------- |
 * | `GET`    | `/`      | `company:read`    | {@link listCompanies}   | {@link listCompaniesSchema}   |
 * | `GET`    | `/:id`   | `company:read`    | {@link getCompanyById}  | {@link getCompanyByIdSchema}  |
 * | `POST`   | `/`      | `company:create`  | {@link createCompany}   | {@link createCompanySchema}   |
 * | `PUT`    | `/:id`   | `company:update`  | {@link updateCompany}   | {@link updateCompanySchema}   |
 * | `DELETE` | `/:id`   | `company:delete`  | {@link deleteCompany}   | {@link deleteCompanySchema}   |
 *
 * @example
 * ```ts
 * await app.register(companiesRoutes, { prefix: '/companies' });
 * ```
 */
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