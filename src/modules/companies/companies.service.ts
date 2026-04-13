import { CompanyRepository } from './companies.repository.js';
import { Company, CreateCompanyBody, UpdateCompanyBody } from './companies.types.js';
import { CsmsJwtPayload } from '../../types/jwt.types.js';
import { NotFoundError, ForbiddenError, ConflictError } from '../../errors/http-errors.js';

export class CompanyService {
  constructor(private readonly repo: CompanyRepository) {}

  async list(caller: CsmsJwtPayload): Promise<Company[]> {
    if (caller.user_role === 'super_admin') {
      return this.repo.findAll();
    }
    // Tenant roles can only see their own company
    const company = await this.repo.findById(caller.company_id!);
    return company ? [company] : [];
  }

  async getOne(id: number, caller: CsmsJwtPayload): Promise<Company> {
    const company = await this.repo.findById(id);
    if (!company) throw new NotFoundError(`Company ${id} not found`);
    this.assertTenantAccess(caller, company.company_id);
    return company;
  }

  async create(body: CreateCompanyBody, caller: CsmsJwtPayload): Promise<Company> {
    const existing = await this.repo.findByName(body.company_name);
    if (existing) throw new ConflictError(`Company '${body.company_name}' already exists`);

    const company = await this.repo.create(body);
    if (!company) throw new Error('Failed to create company');
    return company;
  }

  async update(id: number, body: UpdateCompanyBody, caller: CsmsJwtPayload): Promise<Company> {
    const existing = await this.repo.findById(id);
    if (!existing) throw new NotFoundError(`Company ${id} not found`);
    this.assertTenantAccess(caller, existing.company_id);

    const updated = await this.repo.update(id, body);
    if (!updated) throw new NotFoundError(`Company ${id} not found`);
    return updated;
  }

  async delete(id: number, caller: CsmsJwtPayload): Promise<void> {
    const existing = await this.repo.findById(id);
    if (!existing) throw new NotFoundError(`Company ${id} not found`);
    this.assertTenantAccess(caller, existing.company_id);
    await this.repo.delete(id);
  }

  private assertTenantAccess(caller: CsmsJwtPayload, resourceCompanyId: number): void {
    if (caller.user_role === 'super_admin') return;
    if (caller.company_id !== resourceCompanyId) {
      throw new ForbiddenError('Access denied to this company');
    }
  }
}
