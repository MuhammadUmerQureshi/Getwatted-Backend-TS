import type { Pool } from 'pg';
import { DriversRepository } from './drivers.repository.js';
import type { Driver, UpdateDriverBody } from './drivers.types.js';
import type { JwtPayload } from '../../types/jwt.types.js';
import { NotFoundError, ForbiddenError, BadRequestError } from '../../errors/http-errors.js';
import { createLogger } from '../../logger/index.js';

const log = createLogger('drivers.service');

export class DriversService {
    private readonly repo: DriversRepository;

    constructor(pool: Pool) {
        this.repo = new DriversRepository(pool);
    }

    async getAll(caller: JwtPayload): Promise<Driver[]> {
        if (caller.user_role === 'super_admin') return this.repo.findAll();
        if (caller.company_id === undefined) throw new ForbiddenError('No company assigned');
        return this.repo.findByCompanyId(caller.company_id);
    }

    async getById(id: number, caller: JwtPayload): Promise<Driver> {
        const driver = await this.repo.findById(id);
        if (!driver) throw new NotFoundError(`Driver ${id} not found`);
        this.enforceScope(driver, caller);
        return driver;
    }

    async update(id: number, body: UpdateDriverBody, caller: JwtPayload): Promise<Driver> {
        const existing = await this.repo.findById(id);
        if (!existing) throw new NotFoundError(`Driver ${id} not found`);
        this.enforceScope(existing, caller);

        if (body.driver_group_id != null) {
            const companyId = existing.user_company_id;
            if (companyId !== null) {
                await this.assertGroupBelongsToCompany(body.driver_group_id, companyId);
            }
        }

        if (Object.keys(body).length === 0) return existing;

        try {
            const updated = await this.repo.update(id, body);
            if (!updated) throw new NotFoundError(`Driver ${id} not found`);
            return updated;
        } catch (err: unknown) {
            log.error({ err }, 'Failed to update driver');
            throw err;
        }
    }

    async delete(id: number, caller: JwtPayload): Promise<void> {
        const existing = await this.repo.findById(id);
        if (!existing) throw new NotFoundError(`Driver ${id} not found`);
        this.enforceScope(existing, caller);

        const deleted = await this.repo.delete(id);
        if (!deleted) throw new NotFoundError(`Driver ${id} not found`);
    }

    private enforceScope(target: Driver, caller: JwtPayload): void {
        if (caller.user_role === 'super_admin') return;
        if (caller.user_role === 'driver' && target.driver_user_id !== caller.sub) {
            throw new ForbiddenError('Access denied to this driver');
        }
        if (caller.user_role !== 'driver' && target.user_company_id !== caller.company_id) {
            throw new ForbiddenError('Access denied to this driver');
        }
    }

    private async assertGroupBelongsToCompany(groupId: number, companyId: number): Promise<void> {
        const groupCompanyId = await this.repo.findGroupCompanyId(groupId);
        if (groupCompanyId === null) throw new NotFoundError('Driver group not found');
        if (groupCompanyId !== companyId) throw new BadRequestError('Driver group does not belong to the specified company');
    }
}