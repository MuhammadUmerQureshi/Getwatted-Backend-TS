import { PermissionRepository } from './permissions.repository.js';
import { Permission, CreatePermissionBody, UpdatePermissionBody } from './permissions.types.js';
import { NotFoundError } from '../../errors/http-errors.js';

export class PermissionService {
  constructor(private readonly repo: PermissionRepository) {}

  list(): Promise<Permission[]> {
    return this.repo.findAll();
  }

  async getOne(id: number): Promise<Permission> {
    const perm = await this.repo.findById(id);
    if (!perm) throw new NotFoundError(`Permission ${id} not found`);
    return perm;
  }

  async create(body: CreatePermissionBody): Promise<Permission> {
    const perm = await this.repo.create(body);
    if (!perm) throw new Error('Failed to create permission');
    return perm;
  }

  async update(id: number, body: UpdatePermissionBody): Promise<Permission> {
    const existing = await this.repo.findById(id);
    if (!existing) throw new NotFoundError(`Permission ${id} not found`);
    const updated = await this.repo.update(id, body);
    return updated ?? existing;
  }

  async delete(id: number): Promise<void> {
    const existing = await this.repo.findById(id);
    if (!existing) throw new NotFoundError(`Permission ${id} not found`);
    await this.repo.delete(id);
  }
}
