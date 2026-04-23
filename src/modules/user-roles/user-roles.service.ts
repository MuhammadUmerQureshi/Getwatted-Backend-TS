import type { Pool } from 'pg';
import { UserRolesRepository } from './user-roles.repository.js';
import type { UserRole, CreateUserRoleBody, UpdateUserRoleBody } from './user-roles.types.js';
import { NotFoundError, ConflictError } from '../../errors/http-errors.js';
import { createLogger } from '../../logger/index.js';

const log = createLogger('user-roles.service');

export class UserRolesService {
    private readonly repo: UserRolesRepository;

    constructor(pool: Pool) {
        this.repo = new UserRolesRepository(pool);
    }

    async getAll(): Promise<UserRole[]> {
        return this.repo.findAll();
    }

    async getById(id: number): Promise<UserRole> {
        const role = await this.repo.findById(id);
        if (!role) throw new NotFoundError(`User role ${id} not found`);
        return role;
    }

    async create(body: CreateUserRoleBody): Promise<UserRole> {
        try {
            return await this.repo.create(body);
        } catch (err: unknown) {
            if (isUniqueViolation(err)) {
                throw new ConflictError(`Role name '${body.user_role_name}' already exists`);
            }
            log.error({ err }, 'Failed to create user role');
            throw err;
        }
    }

    async update(id: number, body: UpdateUserRoleBody): Promise<UserRole> {
        const updated = await this.repo.update(id, body);
        if (!updated) throw new NotFoundError(`User role ${id} not found`);
        return updated;
    }

    async delete(id: number): Promise<void> {
        const deleted = await this.repo.delete(id);
        if (!deleted) throw new NotFoundError(`User role ${id} not found`);
    }
}

function isUniqueViolation(err: unknown): boolean {
    return typeof err === 'object' && err !== null && (err as { code?: string }).code === '23505';
}