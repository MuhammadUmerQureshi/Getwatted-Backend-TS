/**
 * Service layer for the connectors module.
 *
 * @remarks
 * Owns business logic for the connector resource: tenant scoping
 * via the joined company id, the composite-key lookup pattern, and
 * translating Postgres error codes into the project's domain error
 * hierarchy.
 *
 * Connectors have a 4-part composite primary key
 * `(connector_id, connector_company_id, connector_site_id, connector_charger_id)`.
 * Routes accept the 3-part `:site_id/:charger_id/:connector_id` triple
 * and the company id is resolved server-side: super-admins go through
 * {@link ConnectorsRepository.findCompanyId}, every other role uses
 * the JWT `company_id`.
 *
 * Live state field `connector_status` is updated by the OCPP-J
 * gateway from `StatusNotification`; this service accepts updates
 * to it for operator overrides but the gateway is the canonical
 * writer.
 *
 * Foreign-key violations on `INSERT` (when the supplied charger /
 * site / company doesn't exist) are surfaced as **404 Not Found**
 * via {@link mapDbError}'s `notFound.foreignKey`. On `DELETE`, the
 * same SQLSTATE means "this connector is referenced by charging
 * sessions" and is surfaced as **409 Conflict**.
 *
 * @packageDocumentation
 */

import type { Pool } from 'pg';
import { ConnectorsRepository } from './connectors.repository.js';
import type { Connector, CreateConnector, UpdateConnector } from './connectors.types.js';
import type { JwtPayload } from '../../types/jwt.types.js';
import { NotFoundError, ForbiddenError, BadRequestError } from '../../errors/http-errors.js';
import { mapDbError } from '../../errors/db-error-mapper.js';
import { createLogger } from '../../logger/index.js';

/**
 * Module-scoped logger.
 */
const log = createLogger('connectors.service');

/**
 * Business logic for the connector resource.
 */
export class ConnectorsService {
    private readonly repo: ConnectorsRepository;

    /**
     * @param pool - Request-scoped Postgres pool, normally `request.server.db`.
     */
    constructor(pool: Pool) {
        this.repo = new ConnectorsRepository(pool);
    }

    /**
     * List connectors visible to the caller.
     *
     * @throws {@link ForbiddenError} When a non-super-admin caller has
     *         no `company_id` claim.
     */
    async getAll(caller: JwtPayload): Promise<Connector[]> {
        if (caller.user_role === 'super_admin') return this.repo.findAll();
        if (caller.company_id === undefined) throw new ForbiddenError('No company assigned');
        return this.repo.findByCompanyId(caller.company_id);
    }

    /**
     * Look up a single connector by its composite key.
     *
     * @param siteId - `connector_site_id` from the URL.
     * @param chargerId - `connector_charger_id` from the URL.
     * @param connectorId - `connector_id` from the URL.
     * @param caller - The authenticated user (from `request.user`).
     * @returns The matching {@link Connector}.
     *
     * @throws {@link NotFoundError} When no row matches.
     * @throws {@link ForbiddenError} When a non-super-admin caller has
     *         no `company_id`, or when the resolved row belongs to a
     *         different tenant.
     *
     * @remarks
     * Super-admins use a separate
     * {@link ConnectorsRepository.findCompanyId} lookup to resolve
     * the company portion of the composite key (because they have
     * no implicit tenant), then the same per-tenant `findById` as
     * everyone else. This keeps a single canonical query path and
     * avoids existence-leak via cross-tenant lookups.
     */
    async getById(siteId: number, chargerId: number, connectorId: number, caller: JwtPayload): Promise<Connector> {
        let companyId: number;
        if (caller.user_role === 'super_admin') {
            const found = await this.repo.findCompanyId(siteId, chargerId, connectorId);
            if (found === null) throw new NotFoundError(`Connector ${connectorId} not found`);
            companyId = found;
        } else {
            if (caller.company_id === undefined) throw new ForbiddenError('No company assigned');
            companyId = caller.company_id;
        }
        const connector = await this.repo.findById(siteId, chargerId, connectorId, companyId);
        if (!connector) throw new NotFoundError(`Connector ${connectorId} not found`);
        this.enforceScope(connector, caller);
        return connector;
    }

    /**
     * Create a new connector.
     *
     * @throws {@link BadRequestError} When a super-admin caller omits
     *         `connector_company_id`.
     * @throws {@link ForbiddenError} When a non-super-admin caller has
     *         no `company_id` claim.
     * @throws {@link NotFoundError} When the supplied charger / site /
     *         company does not exist (translated by {@link mapDbError}
     *         via `notFound.foreignKey`).
     * @throws {@link ConflictError} When the composite key already
     *         exists.
     */
    async create(body: CreateConnector, caller: JwtPayload): Promise<Connector> {
        let companyId: number;
        if (caller.user_role === 'super_admin') {
            if (body.connector_company_id == null) throw new BadRequestError('connector_company_id is required for super_admin');
            companyId = body.connector_company_id;
        } else {
            if (caller.company_id === undefined) throw new ForbiddenError('No company assigned');
            companyId = caller.company_id;
        }

        try {
            return await this.repo.create(companyId, body);
        } catch (err: unknown) {
            log.error({ err }, 'Failed to create connector');
            mapDbError(err, {
                resource: 'Connector',
                notFound: { foreignKey: 'Referenced charger, site, or company not found' },
            });
        }
    }

    /**
     * Apply a partial update to a connector.
     *
     * @returns The updated row, or — when `body` is empty — the
     *          existing row unchanged.
     *
     * @throws {@link NotFoundError} When the row does not exist before
     *         or after the update.
     * @throws {@link ForbiddenError} When the caller is scoped to a
     *         different tenant.
     */
    async update(siteId: number, chargerId: number, connectorId: number, body: UpdateConnector, caller: JwtPayload): Promise<Connector> {
        const existing = await this.getById(siteId, chargerId, connectorId, caller);
        this.enforceScope(existing, caller);

        if (Object.keys(body).length === 0) return existing;

        const updated = await this.repo.update(siteId, chargerId, connectorId, existing.connector_company_id, body);
        if (!updated) throw new NotFoundError(`Connector ${connectorId} not found`);
        return updated;
    }

    /**
     * Delete a connector.
     *
     * @throws {@link NotFoundError} When no row matched the supplied composite key.
     * @throws {@link ForbiddenError} When the caller is scoped to a
     *         different tenant.
     * @throws {@link ConflictError} When charging sessions still
     *         reference the connector. Translation handled by
     *         {@link mapDbError} (Postgres FK violation `23503`).
     */
    async delete(siteId: number, chargerId: number, connectorId: number, caller: JwtPayload): Promise<void> {
        const existing = await this.getById(siteId, chargerId, connectorId, caller);
        this.enforceScope(existing, caller);

        let deleted: boolean;
        try {
            deleted = await this.repo.delete(siteId, chargerId, connectorId, existing.connector_company_id);
        } catch (err: unknown) {
            log.error({ err }, 'Failed to delete connector');
            mapDbError(err, {
                resource: 'Connector',
                conflict: { foreignKey: 'Connector is referenced by charging sessions and cannot be deleted' },
            });
        }
        if (!deleted) throw new NotFoundError(`Connector ${connectorId} not found`);
    }

    /**
     * Tenant-scope guard.
     *
     * @throws {@link ForbiddenError} When the caller is not a
     *         `super_admin` and the row's `connector_company_id`
     *         does not match the caller's `company_id`.
     */
    private enforceScope(target: Connector, caller: JwtPayload): void {
        if (caller.user_role === 'super_admin') return;
        if (target.connector_company_id !== caller.company_id) throw new ForbiddenError('Access denied to this connector');
    }
}
