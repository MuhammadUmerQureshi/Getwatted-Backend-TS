import type { Pool } from 'pg';
import { TariffsRepository } from './tariffs.repository.js';
import type { Tariff, CreateTariffBody, UpdateTariffBody } from './tariffs.types.js';
import type { JwtPayload } from '../../types/jwt.types.js';
import { NotFoundError, ConflictError, ForbiddenError, BadRequestError } from '../../errors/http-errors.js';
import { createLogger } from '../../logger/index.js';

const log = createLogger('tariffs.service');

export class TariffsService {
    private readonly repo: TariffsRepository;

    constructor(pool: Pool) {
        this.repo = new TariffsRepository(pool);
    }

    async getAll(caller: JwtPayload): Promise<Tariff[]> {
        if (caller.user_role === 'super_admin') return this.repo.findAll();
        if (caller.company_id === undefined) throw new ForbiddenError('No company assigned');
        return this.repo.findByCompanyId(caller.company_id);
    }

    async getById(id: number, caller: JwtPayload): Promise<Tariff> {
        const tariff = await this.repo.findById(id);
        if (!tariff) throw new NotFoundError(`Tariff ${id} not found`);
        this.enforceScope(tariff, caller);
        return tariff;
    }

    async create(body: CreateTariffBody, caller: JwtPayload): Promise<Tariff> {
        let companyId: number;
        if (caller.user_role === 'super_admin') {
            if (body.tariffs_company_id == null) throw new BadRequestError('tariffs_company_id is required for super_admin');
            companyId = body.tariffs_company_id;
        } else {
            companyId = caller.company_id!;
        }

        try {
            return await this.repo.create(companyId, body);
        } catch (err: unknown) {
            if (isUniqueViolation(err)) throw new ConflictError('A tariff with this name already exists in this company');
            if (isForeignKeyViolation(err)) throw new NotFoundError('Referenced resource not found');
            log.error({ err }, 'Failed to create tariff');
            throw err;
        }
    }

    async update(id: number, body: UpdateTariffBody, caller: JwtPayload): Promise<Tariff> {
        const existing = await this.repo.findById(id);
        if (!existing) throw new NotFoundError(`Tariff ${id} not found`);
        this.enforceScope(existing, caller);

        if (caller.user_role !== 'super_admin') {
            delete body.tariffs_company_id;
        }

        if (Object.keys(body).length === 0) return existing;

        try {
            const updated = await this.repo.update(id, body);
            if (!updated) throw new NotFoundError(`Tariff ${id} not found`);
            return updated;
        } catch (err: unknown) {
            if (isUniqueViolation(err)) throw new ConflictError('A tariff with this name already exists in this company');
            if (isForeignKeyViolation(err)) throw new NotFoundError('Referenced resource not found');
            log.error({ err }, 'Failed to update tariff');
            throw err;
        }
    }

    async delete(id: number, caller: JwtPayload): Promise<void> {
        const existing = await this.repo.findById(id);
        if (!existing) throw new NotFoundError(`Tariff ${id} not found`);
        this.enforceScope(existing, caller);

        try {
            const deleted = await this.repo.delete(id);
            if (!deleted) throw new NotFoundError(`Tariff ${id} not found`);
        } catch (err: unknown) {
            if (isForeignKeyViolation(err)) throw new ConflictError('Tariff is assigned to a drivers group and cannot be deleted');
            log.error({ err }, 'Failed to delete tariff');
            throw err;
        }
    }

    private enforceScope(target: Tariff, caller: JwtPayload): void {
        if (caller.user_role === 'super_admin') return;
        if (target.tariffs_company_id !== caller.company_id) throw new ForbiddenError('Access denied to this tariff');
    }
}

function isUniqueViolation(err: unknown): boolean {
    return typeof err === 'object' && err !== null && (err as { code?: string }).code === '23505';
}

function isForeignKeyViolation(err: unknown): boolean {
    return typeof err === 'object' && err !== null && (err as { code?: string }).code === '23503';
}