import type { Pool } from 'pg';
import { ChargersRepository } from './chargers.repository.js';
import type { Charger, CreateChargerBody, UpdateChargerBody } from './chargers.types.js';
import type { JwtPayload } from '../../types/jwt.types.js';
import { NotFoundError, ConflictError, ForbiddenError, BadRequestError } from '../../errors/http-errors.js';
import { createLogger } from '../../logger/index.js';

const log = createLogger('chargers.service');

export class ChargersService {
    private readonly repo: ChargersRepository;

    constructor(pool: Pool) {
        this.repo = new ChargersRepository(pool);
    }

    async getAll(caller: JwtPayload): Promise<Charger[]> {
        if (caller.user_role === 'super_admin') return this.repo.findAll();
        if (caller.company_id === undefined) throw new ForbiddenError('No company assigned');
        return this.repo.findByCompanyId(caller.company_id);
    }

    async getById(siteId: number, chargerId: number, caller: JwtPayload): Promise<Charger> {
        let charger: Charger | null;
        if (caller.user_role === 'super_admin') {
            charger = await this.repo.findByIdNoCompany(siteId, chargerId);
        } else {
            if (caller.company_id === undefined) throw new ForbiddenError('No company assigned');
            charger = await this.repo.findById(siteId, chargerId, caller.company_id);
        }
        if (!charger) throw new NotFoundError(`Charger ${chargerId} not found`);
        this.enforceScope(charger, caller);
        return charger;
    }

    async create(body: CreateChargerBody, caller: JwtPayload): Promise<Charger> {
        let companyId: number;
        if (caller.user_role === 'super_admin') {
            if (body.charger_company_id == null) throw new BadRequestError('charger_company_id is required for super_admin');
            companyId = body.charger_company_id;
        } else {
            if (caller.company_id === undefined) throw new ForbiddenError('No company assigned');
            companyId = caller.company_id;
        }

        try {
            return await this.repo.create(companyId, body);
        } catch (err: unknown) {
            if (isUniqueViolation(err)) throw new ConflictError('A charger with this name already exists at this site');
            if (isForeignKeyViolation(err)) throw new NotFoundError('Referenced site or company not found');
            log.error({ err }, 'Failed to create charger');
            throw err;
        }
    }

    async update(siteId: number, chargerId: number, body: UpdateChargerBody, caller: JwtPayload): Promise<Charger> {
        const existing = await this.getById(siteId, chargerId, caller);
        this.enforceScope(existing, caller);

        if (caller.user_role !== 'super_admin') {
            delete body.charger_company_id;
        }

        if (Object.keys(body).length === 0) return existing;

        try {
            const companyId = existing.charger_company_id;
            const updated = await this.repo.update(siteId, chargerId, companyId, body);
            if (!updated) throw new NotFoundError(`Charger ${chargerId} not found`);
            return updated;
        } catch (err: unknown) {
            if (isUniqueViolation(err)) throw new ConflictError('A charger with this name already exists at this site');
            log.error({ err }, 'Failed to update charger');
            throw err;
        }
    }

    async delete(siteId: number, chargerId: number, caller: JwtPayload): Promise<void> {
        const existing = await this.getById(siteId, chargerId, caller);
        this.enforceScope(existing, caller);

        try {
            const deleted = await this.repo.delete(siteId, chargerId, existing.charger_company_id);
            if (!deleted) throw new NotFoundError(`Charger ${chargerId} not found`);
        } catch (err: unknown) {
            if (isForeignKeyViolation(err)) throw new ConflictError('Charger has connectors or sessions and cannot be deleted');
            log.error({ err }, 'Failed to delete charger');
            throw err;
        }
    }

    private enforceScope(target: Charger, caller: JwtPayload): void {
        if (caller.user_role === 'super_admin') return;
        if (target.charger_company_id !== caller.company_id) throw new ForbiddenError('Access denied to this charger');
    }
}

function isUniqueViolation(err: unknown): boolean {
    return typeof err === 'object' && err !== null && (err as { code?: string }).code === '23505';
}

function isForeignKeyViolation(err: unknown): boolean {
    return typeof err === 'object' && err !== null && (err as { code?: string }).code === '23503';
}
