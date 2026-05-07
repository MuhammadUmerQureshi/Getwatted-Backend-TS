/**
 * Route registration for the authentication module.
 *
 * @remarks
 * Wired into the root application as `/auth` in
 * {@link ../../main.js | main.ts}. This scope sits **outside** the
 * authenticated plugin tree — clients must be able to reach `/auth/login`
 * without a bearer token in order to obtain one.
 *
 * @packageDocumentation
 */

import type { FastifyInstance } from 'fastify';
import { loginHandler } from './auth.controller.js';
import { postLoginSchema } from './auth.schema.js';

/**
 * Register the authentication routes on a Fastify instance.
 *
 * @param fastify - The Fastify instance (or encapsulated scope) these
 * routes attach to. `main.ts` passes a scope prefixed with `/auth`, so
 * the `/login` route below is reachable at `POST /auth/login`.
 *
 * @remarks
 * Currently exposes a single endpoint:
 *
 * | Method | Path     | Handler                 | Schema                    |
 * | ------ | -------- | ----------------------- | ------------------------- |
 * | `POST` | `/login` | {@link loginHandler}    | {@link postLoginSchema}   |
 *
 * @example
 * ```ts
 * await app.register(authRoutes, { prefix: '/auth' });
 * ```
 */
export async function authRoutes(fastify: FastifyInstance) {
    fastify.route({
        method: 'POST',
        url: '/login',
        schema: postLoginSchema,
        handler: loginHandler,
    });
}