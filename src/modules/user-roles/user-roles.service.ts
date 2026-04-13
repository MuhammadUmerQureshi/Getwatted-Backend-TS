import { UserRoleRepository } from './user-roles.repository.js';
import { UserRole, CreateUserRoleBody, UpdateUserRoleBody } from './user-roles.types.js';
import { NotFoundError } from '../../errors/http-errors.js';

export class UserRoleService {
  constructor(private readonly repo: UserRoleRepository) {}

  list(): Promise<UserRole[]> {
    return this.repo.findAll();
  }

  async getOne(id: number): Promise<UserRole> {
    const role = await this.repo.findById(id);
    if (!role) throw new NotFoundError(`User role ${id} not found`);
    return role;
  }

  async create(body: CreateUserRoleBody): Promise<UserRole> {
    const role = await this.repo.create(body);
    if (!role) throw new Error('Failed to create user role');
    return role;
  }

  async update(id: number, body: UpdateUserRoleBody): Promise<UserRole> {
    const existing = await this.repo.findById(id);
    if (!existing) throw new NotFoundError(`User role ${id} not found`);
    const updated = await this.repo.update(id, body);
    return updated ?? existing;
  }

  async delete(id: number): Promise<void> {
    const existing = await this.repo.findById(id);
    if (!existing) throw new NotFoundError(`User role ${id} not found`);
    await this.repo.delete(id);
  }
}
