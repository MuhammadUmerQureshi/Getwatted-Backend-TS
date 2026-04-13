import { Pool } from 'pg';
import { UserRepository } from './users.repository.js';
import { User, CreateUserBody, UpdateUserBody } from './users.types.js';
import { KeycloakAdminService } from '../../keycloak/keycloak-admin.service.js';
import { CsmsJwtPayload, UserRole } from '../../types/jwt.types.js';
import {
  NotFoundError,
  ForbiddenError,
  ConflictError,
  BadRequestError,
} from '../../errors/http-errors.js';

export class UserService {
  constructor(
    private readonly repo: UserRepository,
    private readonly keycloak: KeycloakAdminService,
    private readonly pool: Pool,
  ) {}

  async list(caller: CsmsJwtPayload): Promise<User[]> {
    if (caller.user_role === 'super_admin') return this.repo.findAll();
    return this.repo.findAllByCompany(caller.company_id!);
  }

  async getOne(id: string, caller: CsmsJwtPayload): Promise<User> {
    const user = await this.repo.findById(id);
    if (!user) throw new NotFoundError(`User ${id} not found`);
    this.assertTenantAccess(caller, user.user_company_id);
    return user;
  }

  async create(body: CreateUserBody, caller: CsmsJwtPayload): Promise<User> {
    const existing = await this.repo.findByEmail(body.email);
    if (existing) throw new ConflictError(`Email '${body.email}' is already in use`);

    // Look up the role name for Keycloak attribute
    const roleRow = await this.pool.query<{ user_role_name: string }>(
      `SELECT user_role_name FROM user_roles WHERE user_role_id = $1`,
      [body.role_id],
    );
    if (roleRow.rows.length === 0) {
      throw new BadRequestError(`Invalid role_id: ${body.role_id}`);
    }
    const roleName = roleRow.rows[0].user_role_name as UserRole;

    // Create in Keycloak first
    const keycloakId = await this.keycloak.createUser({
      email: body.email,
      firstName: body.first_name,
      lastName: body.last_name,
      password: body.password,
      role: roleName,
      companyId: body.company_id,
    });

    // Insert into DB; roll back Keycloak user if this fails
    try {
      const user = await this.repo.create(keycloakId, body);
      if (!user) throw new Error('DB insert returned no row');
      return user;
    } catch (err) {
      await this.keycloak.deleteUser(keycloakId).catch(() => null);
      throw err;
    }
  }

  async update(id: string, body: UpdateUserBody, caller: CsmsJwtPayload): Promise<User> {
    const existing = await this.repo.findById(id);
    if (!existing) throw new NotFoundError(`User ${id} not found`);

    // Drivers/managers can only update themselves
    if (caller.user_role === 'driver' || caller.user_role === 'manager') {
      if (caller.sub !== id) throw new ForbiddenError('You can only update your own profile');
    } else {
      this.assertTenantAccess(caller, existing.user_company_id);
    }

    if (body.password) {
      await this.keycloak.resetPassword(id, body.password);
    }

    const updated = await this.repo.update(id, body);
    return updated ?? existing;
  }

  async delete(id: string, caller: CsmsJwtPayload): Promise<void> {
    const existing = await this.repo.findById(id);
    if (!existing) throw new NotFoundError(`User ${id} not found`);
    this.assertTenantAccess(caller, existing.user_company_id);

    await this.keycloak.deleteUser(id);
    await this.repo.delete(id);
  }

  private assertTenantAccess(caller: CsmsJwtPayload, resourceCompanyId: number | null): void {
    if (caller.user_role === 'super_admin') return;
    if (caller.company_id !== resourceCompanyId) {
      throw new ForbiddenError('Access denied to this user');
    }
  }
}
