import { RolePermissionRepository } from './role-permissions.repository.js';
import { RolePermission, CreateRolePermissionBody } from './role-permissions.types.js';
import { NotFoundError } from '../../errors/http-errors.js';

export class RolePermissionService {
  constructor(private readonly repo: RolePermissionRepository) {}

  list(): Promise<RolePermission[]> {
    return this.repo.findAll();
  }

  async create(body: CreateRolePermissionBody): Promise<RolePermission> {
    const rp = await this.repo.create(body);
    if (!rp) throw new Error('Failed to create role permission');
    return rp;
  }

  async delete(id: number): Promise<void> {
    const deleted = await this.repo.delete(id);
    if (!deleted) throw new NotFoundError(`Role permission ${id} not found`);
  }
}
