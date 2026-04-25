import type { Pool } from 'pg';
import { ConnectorsRepository } from './connectors.repository.js';
import type { Connector, CreateConnectorBody, UpdateConnectorBody } from './connectors.types.js';
import type { JwtPayload } from '../../types/jwt.types.js';
import { NotFoundError, ConflictError, ForbiddenError, BadRequestError } from '../../errors/http-errors.js';
import { createLogger } from '../../logger/index.js';

const log = createLogger('connectors.service');

export class ConnectorsService {
    private readonly repo: ConnectorsRepository;

    constructor(pool: Pool) {
        this.repo = new ConnectorsRepository(pool);
    }

    async getAll(caller: JwtPayload): Promise<Connector[]> {
        if (caller.user_role === 'super_admin') return this.repo.findAll();
        if (caller.company_id === undefined) throw new ForbiddenError('No company assigned');
        return this.repo.findByCompanyId(caller.company_id);
    }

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

    async create(body: CreateConnectorBody, caller: JwtPayload): Promise<Connector> {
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
            if (isForeignKeyViolation(err)) throw new NotFoundError('Referenced charger, site, or company not found');
            log.error({ err }, 'Failed to create connector');
            throw err;
        }
    }

    async update(siteId: number, chargerId: number, connectorId: number, body: UpdateConnectorBody, caller: JwtPayload): Promise<Connector> {
        const existing = await this.getById(siteId, chargerId, connectorId, caller);
        this.enforceScope(existing, caller);

        if (Object.keys(body).length === 0) return existing;

        const updated = await this.repo.update(siteId, chargerId, connectorId, existing.connector_company_id, body);
        if (!updated) throw new NotFoundError(`Connector ${connectorId} not found`);
        return updated;
    }

    async delete(siteId: number, chargerId: number, connectorId: number, caller: JwtPayload): Promise<void> {
        const existing = await this.getById(siteId, chargerId, connectorId, caller);
        this.enforceScope(existing, caller);

        try {
            const deleted = await this.repo.delete(siteId, chargerId, connectorId, existing.connector_company_id);
            if (!deleted) throw new NotFoundError(`Connector ${connectorId} not found`);
        } catch (err: unknown) {
            if (isForeignKeyViolation(err)) throw new ConflictError('Connector is referenced by charging sessions and cannot be deleted');
            log.error({ err }, 'Failed to delete connector');
            throw err;
        }
    }

    private enforceScope(target: Connector, caller: JwtPayload): void {
        if (caller.user_role === 'super_admin') return;
        if (target.connector_company_id !== caller.company_id) throw new ForbiddenError('Access denied to this connector');
    }
}

function isForeignKeyViolation(err: unknown): boolean {
    return typeof err === 'object' && err !== null && (err as { code?: string }).code === '23503';
}