import type { Pool } from 'pg';
import { DriverGroupsRepository } from './drivers-groups.repository.js';
import type { DriverGroup, CreateDriverGroupBody, UpdateDriverGroupBody } from './drivers-groups.types.js';
import type { JwtPayload } from '../../types/jwt.types.js';
import { NotFoundError, ConflictError, ForbiddenError, BadRequestError } from '../../errors/http-errors.js';
import { createLogger } from '../../logger/index.js';

const log = createLogger('drivers-groups.service');

export class DriverGroupsService {
    private readonly repo: DriverGroupsRepository;

    constructor(pool: Pool) {
        this.repo = new DriverGroupsRepository(pool);
    }

    async getAll(caller: JwtPayload): Promise<DriverGroup[]> {
        if (caller.user_role === 'super_admin') return this.repo.findAll();
        if (caller.company_id === undefined) throw new ForbiddenError('No company assigned');
        return this.repo.findByCompanyId(caller.company_id);
    }

    async getById(id: number, caller: JwtPayload): Promise<DriverGroup> {
        const group = await this.repo.findById(id);
        if (!group) throw new NotFoundError(`Driver group ${id} not found`);
        this.enforceScope(group, caller);
        return group;
    }

    async create(body: CreateDriverGroupBody, caller: JwtPayload): Promise<DriverGroup> {
        let companyId: number;
        if (caller.user_role === 'super_admin') {
            if (body.drivers_group_company_id == null) throw new BadRequestError('drivers_group_company_id is required for super_admin');
            companyId = body.drivers_group_company_id;
        } else {
            companyId = caller.company_id!;
        }

        if (body.drivers_group_tariff_id != null) {
            await this.assertTariffBelongsToCompany(body.drivers_group_tariff_id, companyId);
        }

        try {
            return await this.repo.create(companyId, body);
        } catch (err: unknown) {
            if (isUniqueViolation(err)) throw new ConflictError('A driver group with this name already exists in this company');
            if (isForeignKeyViolation(err)) throw new NotFoundError('Referenced resource not found');
            log.error({ err }, 'Failed to create driver group');
            throw err;
        }
    }

    async update(id: number, body: UpdateDriverGroupBody, caller: JwtPayload): Promise<DriverGroup> {
        const existing = await this.repo.findById(id);
        if (!existing) throw new NotFoundError(`Driver group ${id} not found`);
        this.enforceScope(existing, caller);

        if (caller.user_role !== 'super_admin') {
            delete body.drivers_group_company_id;
        }

        if (body.drivers_group_tariff_id != null) {
            const effectiveCompanyId = body.drivers_group_company_id ?? existing.drivers_group_company_id;
            await this.assertTariffBelongsToCompany(body.drivers_group_tariff_id, effectiveCompanyId);
        }

        if (Object.keys(body).length === 0) return existing;

        try {
            const updated = await this.repo.update(id, body);
            if (!updated) throw new NotFoundError(`Driver group ${id} not found`);
            return updated;
        } catch (err: unknown) {
            if (isUniqueViolation(err)) throw new ConflictError('A driver group with this name already exists in this company');
            if (isForeignKeyViolation(err)) throw new NotFoundError('Referenced resource not found');
            log.error({ err }, 'Failed to update driver group');
            throw err;
        }
    }

    async delete(id: number, caller: JwtPayload): Promise<void> {
        const existing = await this.repo.findById(id);
        if (!existing) throw new NotFoundError(`Driver group ${id} not found`);
        this.enforceScope(existing, caller);

        try {
            const deleted = await this.repo.delete(id);
            if (!deleted) throw new NotFoundError(`Driver group ${id} not found`);
        } catch (err: unknown) {
            if (isForeignKeyViolation(err)) throw new ConflictError('Driver group has assigned drivers and cannot be deleted');
            log.error({ err }, 'Failed to delete driver group');
            throw err;
        }
    }

    private enforceScope(target: DriverGroup, caller: JwtPayload): void {
        if (caller.user_role === 'super_admin') return;
        if (target.drivers_group_company_id !== caller.company_id) throw new ForbiddenError('Access denied to this driver group');
    }

    private async assertTariffBelongsToCompany(tariffId: number, companyId: number): Promise<void> {
        const tariffCompanyId = await this.repo.findTariffCompanyId(tariffId);
        if (tariffCompanyId === null) throw new NotFoundError('Tariff not found');
        if (tariffCompanyId !== companyId) throw new BadRequestError('Tariff does not belong to the specified company');
    }
}

function isUniqueViolation(err: unknown): boolean {
    return typeof err === 'object' && err !== null && (err as { code?: string }).code === '23505';
}

function isForeignKeyViolation(err: unknown): boolean {
    return typeof err === 'object' && err !== null && (err as { code?: string }).code === '23503';
}