import type { Pool } from 'pg';
import { CompaniesRepository } from './companies.repository.js';
import type { Company, CreateCompanyBody, UpdateCompanyBody } from './companies.types.js';
import type { JwtPayload } from '../../types/jwt.types.js';
import { NotFoundError, ConflictError, ForbiddenError } from '../../errors/http-errors.js';
import { createLogger } from '../../logger/index.js';

const log = createLogger('companies.service');

export class CompaniesService {
    private readonly repo: CompaniesRepository;

    constructor(pool: Pool) {
        this.repo = new CompaniesRepository(pool);
    }

    async getAll(user: JwtPayload): Promise<Company[]> {
        if (user.user_role === 'super_admin') return this.repo.findAll();
        if (user.company_id === undefined) throw new ForbiddenError('No company assigned');
        const company = await this.repo.findById(user.company_id);
        return company ? [company] : [];
    }

    async getById(id: number, user: JwtPayload): Promise<Company> {
        this.enforceScope(id, user);
        const company = await this.repo.findById(id);
        if (!company) throw new NotFoundError(`Company ${id} not found`);
        return company;
    }

    async create(body: CreateCompanyBody): Promise<Company> {
        try {
            return await this.repo.create(
                body.company_name,
                body.company_home_photo,
                body.company_brand_colour,
                body.company_brand_logo,
                body.company_brand_favicon
            );
        } catch (err: unknown) {
            if (isUniqueViolation(err)) throw new ConflictError(`Company '${body.company_name}' already exists`);
            log.error({ err }, 'Failed to create company');
            throw err;
        }
    }

    async update(id: number, body: UpdateCompanyBody, user: JwtPayload): Promise<Company> {
        this.enforceScope(id, user);
        const existing = await this.repo.findById(id);
        if (!existing) throw new NotFoundError(`Company ${id} not found`);

        if (Object.keys(body).length === 0) return existing;

        try {
            const updated = await this.repo.update(id, body);
            if (!updated) throw new NotFoundError(`Company ${id} not found`);
            return updated;
        } catch (err: unknown) {
            if (isUniqueViolation(err)) throw new ConflictError(`Company name '${body.company_name}' already exists`);
            log.error({ err }, 'Failed to update company');
            throw err;
        }
    }

    async delete(id: number): Promise<void> {
        try {
            const deleted = await this.repo.delete(id);
            if (!deleted) throw new NotFoundError(`Company ${id} not found`);
        } catch (err: unknown) {
            if (isForeignKeyViolation(err)) throw new ConflictError('Company has users and cannot be deleted');
            log.error({ err }, 'Failed to delete company');
            throw err;
        }
    }

    private enforceScope(companyId: number, user: JwtPayload): void {
        if (user.user_role === 'super_admin') return;
        if (user.company_id !== companyId) throw new ForbiddenError('Access denied to this company');
    }
}

function isUniqueViolation(err: unknown): boolean {
    return typeof err === 'object' && err !== null && (err as { code?: string }).code === '23505';
}

function isForeignKeyViolation(err: unknown): boolean {
    return typeof err === 'object' && err !== null && (err as { code?: string }).code === '23503';
}
