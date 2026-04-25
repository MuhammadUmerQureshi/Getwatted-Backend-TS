import type { Pool } from 'pg';
import { SitesRepository } from './sites.repository.js';
import type { Site, CreateSiteBody, UpdateSiteBody } from './sites.types.js';
import type { JwtPayload } from '../../types/jwt.types.js';
import { NotFoundError, ConflictError, ForbiddenError, BadRequestError } from '../../errors/http-errors.js';
import { createLogger } from '../../logger/index.js';

const log = createLogger('sites.service');

export class SitesService {
    private readonly repo: SitesRepository;

    constructor(pool: Pool) {
        this.repo = new SitesRepository(pool);
    }

    async getAll(caller: JwtPayload): Promise<Site[]> {
        if (caller.user_role === 'super_admin') return this.repo.findAll();
        if (caller.company_id === undefined) throw new ForbiddenError('No company assigned');
        if (caller.user_role === 'manager') return this.repo.findByManagerUserId(caller.sub);
        return this.repo.findByCompanyId(caller.company_id);
    }

    async getById(id: number, caller: JwtPayload): Promise<Site> {
        const site = await this.repo.findById(id);
        if (!site) throw new NotFoundError(`Site ${id} not found`);
        if (caller.user_role === 'manager') {
            const assigned = await this.repo.isManagerAssignedToSite(caller.sub, id);
            if (!assigned) throw new ForbiddenError('Access denied to this site');
        } else {
            this.enforceScope(site, caller);
        }
        return site;
    }

    async create(body: CreateSiteBody, caller: JwtPayload): Promise<Site> {
        let companyId: number;
        if (caller.user_role === 'super_admin') {
            if (body.site_company_id == null) throw new BadRequestError('site_company_id is required for super_admin');
            companyId = body.site_company_id;
        } else {
            companyId = caller.company_id!;
        }

        await this.assertGroupBelongsToCompany(body.site_group_id, companyId);

        try {
            return await this.repo.create(companyId, body);
        } catch (err: unknown) {
            if (isUniqueViolation(err)) throw new ConflictError('A site with this name already exists in this company');
            if (isForeignKeyViolation(err)) throw new NotFoundError('Referenced resource not found');
            log.error({ err }, 'Failed to create site');
            throw err;
        }
    }

    async update(id: number, body: UpdateSiteBody, caller: JwtPayload): Promise<Site> {
        const existing = await this.repo.findById(id);
        if (!existing) throw new NotFoundError(`Site ${id} not found`);
        this.enforceScope(existing, caller);

        if (caller.user_role !== 'super_admin') {
            delete body.site_company_id;
        }

        if (body.site_group_id !== undefined) {
            const effectiveCompanyId = body.site_company_id ?? existing.site_company_id;
            await this.assertGroupBelongsToCompany(body.site_group_id, effectiveCompanyId);
        }

        if (Object.keys(body).length === 0) return existing;

        try {
            const updated = await this.repo.update(id, body);
            if (!updated) throw new NotFoundError(`Site ${id} not found`);
            return updated;
        } catch (err: unknown) {
            if (isUniqueViolation(err)) throw new ConflictError('A site with this name already exists in this company');
            if (isForeignKeyViolation(err)) throw new NotFoundError('Referenced resource not found');
            log.error({ err }, 'Failed to update site');
            throw err;
        }
    }

    async delete(id: number, caller: JwtPayload): Promise<void> {
        const existing = await this.repo.findById(id);
        if (!existing) throw new NotFoundError(`Site ${id} not found`);
        this.enforceScope(existing, caller);

        try {
            const deleted = await this.repo.delete(id);
            if (!deleted) throw new NotFoundError(`Site ${id} not found`);
        } catch (err: unknown) {
            if (isForeignKeyViolation(err)) throw new ConflictError('Site has associated records and cannot be deleted');
            log.error({ err }, 'Failed to delete site');
            throw err;
        }
    }

    private enforceScope(target: Site, caller: JwtPayload): void {
        if (caller.user_role === 'super_admin') return;
        if (target.site_company_id !== caller.company_id) throw new ForbiddenError('Access denied to this site');
    }

    private async assertGroupBelongsToCompany(groupId: number, companyId: number): Promise<void> {
        const groupCompanyId = await this.repo.findGroupCompanyId(groupId);
        if (groupCompanyId === null) throw new NotFoundError('Site group not found');
        if (groupCompanyId !== companyId) throw new BadRequestError('Site group does not belong to the specified company');
    }
}

function isUniqueViolation(err: unknown): boolean {
    return typeof err === 'object' && err !== null && (err as { code?: string }).code === '23505';
}

function isForeignKeyViolation(err: unknown): boolean {
    return typeof err === 'object' && err !== null && (err as { code?: string }).code === '23503';
}