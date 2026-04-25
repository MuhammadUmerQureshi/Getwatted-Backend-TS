import type { Pool } from 'pg';
import { SiteGroupsRepository } from './site-groups.repository.js';
import type { SiteGroup, CreateSiteGroupBody, UpdateSiteGroupBody } from './site-groups.types.js';
import type { JwtPayload } from '../../types/jwt.types.js';
import { NotFoundError, ConflictError, ForbiddenError, BadRequestError } from '../../errors/http-errors.js';
import { createLogger } from '../../logger/index.js';

const log = createLogger('site-groups.service');

export class SiteGroupsService {
    private readonly repo: SiteGroupsRepository;

    constructor(pool: Pool) {
        this.repo = new SiteGroupsRepository(pool);
    }

    async getAll(caller: JwtPayload): Promise<SiteGroup[]> {
        if (caller.user_role === 'super_admin') return this.repo.findAll();
        if (caller.company_id === undefined) throw new ForbiddenError('No company assigned');
        if (caller.user_role === 'manager') return this.repo.findByManagerUserId(caller.sub);
        return this.repo.findByCompanyId(caller.company_id);
    }

    async getById(id: number, caller: JwtPayload): Promise<SiteGroup> {
        const group = await this.repo.findById(id);
        if (!group) throw new NotFoundError(`Site group ${id} not found`);
        if (caller.user_role === 'manager') {
            const assigned = await this.repo.isManagerAssignedToGroup(caller.sub, id);
            if (!assigned) throw new ForbiddenError('Access denied to this site group');
        } else {
            this.enforceScope(group, caller);
        }
        return group;
    }

    async create(body: CreateSiteGroupBody, caller: JwtPayload): Promise<SiteGroup> {
        let companyId: number;
        if (caller.user_role === 'super_admin') {
            if (body.sites_group_company_id == null) throw new BadRequestError('sites_group_company_id is required for super_admin');
            companyId = body.sites_group_company_id;
        } else {
            companyId = caller.company_id!;
        }

        try {
            return await this.repo.create(companyId, body.sites_group_name, body.sites_group_enabled);
        } catch (err: unknown) {
            if (isUniqueViolation(err)) throw new ConflictError('A site group with this name already exists in this company');
            if (isForeignKeyViolation(err)) throw new NotFoundError('Company not found');
            log.error({ err }, 'Failed to create site group');
            throw err;
        }
    }

    async update(id: number, body: UpdateSiteGroupBody, caller: JwtPayload): Promise<SiteGroup> {
        const existing = await this.repo.findById(id);
        if (!existing) throw new NotFoundError(`Site group ${id} not found`);
        this.enforceScope(existing, caller);

        if (caller.user_role !== 'super_admin') {
            delete body.sites_group_company_id;
        }

        if (Object.keys(body).length === 0) return existing;

        try {
            const updated = await this.repo.update(id, body);
            if (!updated) throw new NotFoundError(`Site group ${id} not found`);
            return updated;
        } catch (err: unknown) {
            if (isUniqueViolation(err)) throw new ConflictError('A site group with this name already exists in this company');
            if (isForeignKeyViolation(err)) throw new NotFoundError('Company not found');
            log.error({ err }, 'Failed to update site group');
            throw err;
        }
    }

    async delete(id: number, caller: JwtPayload): Promise<void> {
        const existing = await this.repo.findById(id);
        if (!existing) throw new NotFoundError(`Site group ${id} not found`);
        this.enforceScope(existing, caller);

        try {
            const deleted = await this.repo.delete(id);
            if (!deleted) throw new NotFoundError(`Site group ${id} not found`);
        } catch (err: unknown) {
            if (isForeignKeyViolation(err)) throw new ConflictError('Site group has associated sites and cannot be deleted');
            log.error({ err }, 'Failed to delete site group');
            throw err;
        }
    }

    private enforceScope(target: SiteGroup, caller: JwtPayload): void {
        if (caller.user_role === 'super_admin') return;
        if (target.sites_group_company_id !== caller.company_id) throw new ForbiddenError('Access denied to this site group');
    }
}

function isUniqueViolation(err: unknown): boolean {
    return typeof err === 'object' && err !== null && (err as { code?: string }).code === '23505';
}

function isForeignKeyViolation(err: unknown): boolean {
    return typeof err === 'object' && err !== null && (err as { code?: string }).code === '23503';
}