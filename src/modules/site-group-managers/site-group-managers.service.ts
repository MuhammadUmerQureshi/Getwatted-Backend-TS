import type { Pool } from 'pg';
import { SiteGroupManagersRepository } from './site-group-managers.repository.js';
import type { SiteGroupManager, CreateSiteGroupManagerBody, UpdateSiteGroupManagerBody } from './site-group-managers.types.js';
import type { JwtPayload } from '../../types/jwt.types.js';
import { NotFoundError, ConflictError, ForbiddenError, BadRequestError } from '../../errors/http-errors.js';
import { createLogger } from '../../logger/index.js';

const log = createLogger('site-group-managers.service');

export class SiteGroupManagersService {
    private readonly repo: SiteGroupManagersRepository;

    constructor(pool: Pool) {
        this.repo = new SiteGroupManagersRepository(pool);
    }

    async getAll(caller: JwtPayload): Promise<SiteGroupManager[]> {
        if (caller.user_role === 'super_admin') return this.repo.findAll();
        if (caller.company_id === undefined) throw new ForbiddenError('No company assigned');
        if (caller.user_role === 'manager') return this.repo.findByManagerUserId(caller.sub);
        return this.repo.findByCompanyId(caller.company_id);
    }

    async getById(id: number, caller: JwtPayload): Promise<SiteGroupManager> {
        const record = await this.repo.findById(id);
        if (!record) throw new NotFoundError(`Assignment ${id} not found`);
        this.enforceScope(record, caller);
        return record;
    }

    async create(body: CreateSiteGroupManagerBody, caller: JwtPayload): Promise<SiteGroupManager> {
        if (caller.user_role !== 'super_admin') {
            if (caller.company_id === undefined) throw new ForbiddenError('No company assigned');
            await this.assertGroupBelongsToCompany(body.site_group_id, caller.company_id);
        }

        await this.assertUserIsManager(body.manager_user_id);

        try {
            return await this.repo.create(body);
        } catch (err: unknown) {
            if (isUniqueViolation(err)) throw new ConflictError('Manager is already assigned to this group');
            if (isForeignKeyViolation(err)) throw new NotFoundError('Site group or user not found');
            log.error({ err }, 'Failed to create assignment');
            throw err;
        }
    }

    async update(id: number, body: UpdateSiteGroupManagerBody, caller: JwtPayload): Promise<SiteGroupManager> {
        const existing = await this.repo.findById(id);
        if (!existing) throw new NotFoundError(`Assignment ${id} not found`);
        this.enforceScope(existing, caller);

        const updated = await this.repo.update(id, body.sites_group_manager_is_active);
        if (!updated) throw new NotFoundError(`Assignment ${id} not found`);
        return updated;
    }

    async delete(id: number, caller: JwtPayload): Promise<void> {
        const existing = await this.repo.findById(id);
        if (!existing) throw new NotFoundError(`Assignment ${id} not found`);
        this.enforceScope(existing, caller);

        const deleted = await this.repo.delete(id);
        if (!deleted) throw new NotFoundError(`Assignment ${id} not found`);
    }

    private enforceScope(target: SiteGroupManager, caller: JwtPayload): void {
        if (caller.user_role === 'super_admin') return;
        if (caller.user_role === 'manager') {
            if (target.manager_user_id !== caller.sub) throw new ForbiddenError('Access denied to this assignment');
            return;
        }
        if (target.sites_group_company_id !== caller.company_id) throw new ForbiddenError('Access denied to this assignment');
    }

    private async assertGroupBelongsToCompany(groupId: number, companyId: number): Promise<void> {
        const groupCompanyId = await this.repo.findGroupCompanyId(groupId);
        if (groupCompanyId === null) throw new NotFoundError('Site group not found');
        if (groupCompanyId !== companyId) throw new BadRequestError('Site group does not belong to your company');
    }

    private async assertUserIsManager(userId: string): Promise<void> {
        const roleName = await this.repo.findUserRoleName(userId);
        if (roleName === null) throw new NotFoundError('User not found');
        if (roleName !== 'manager') throw new BadRequestError('User is not a manager');
    }
}

function isUniqueViolation(err: unknown): boolean {
    return typeof err === 'object' && err !== null && (err as { code?: string }).code === '23505';
}

function isForeignKeyViolation(err: unknown): boolean {
    return typeof err === 'object' && err !== null && (err as { code?: string }).code === '23503';
}