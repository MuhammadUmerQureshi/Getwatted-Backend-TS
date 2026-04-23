import type { Pool } from 'pg';
import { RolePermissionsRepository } from './role-permissions.repository.js';
import type { RolePermission, CreateRolePermissionBody } from './role-permissions.types.js';
import { NotFoundError, ConflictError } from '../../errors/http-errors.js';
import { createLogger } from '../../logger/index.js';

const log = createLogger('role-permissions.service');

export class RolePermissionsService {
    private readonly repo: RolePermissionsRepository;

    constructor(pool: Pool) {
        this.repo = new RolePermissionsRepository(pool);
    }

    async getAll(): Promise<RolePermission[]> {
        return this.repo.findAll();
    }

    async getById(id: number): Promise<RolePermission> {
        const rp = await this.repo.findById(id);
        if (!rp) throw new NotFoundError(`Role permission ${id} not found`);
        return rp;
    }

    async create(body: CreateRolePermissionBody): Promise<RolePermission> {
        try {
            const id = await this.repo.create(body.user_role_id, body.permission_id);
            return (await this.repo.findById(id))!;
        } catch (err: unknown) {
            if (isUniqueViolation(err)) throw new ConflictError('Assignment already exists');
            if (isForeignKeyViolation(err)) throw new NotFoundError('Role or permission not found');
            log.error({ err }, 'Failed to create role permission');
            throw err;
        }
    }

    async delete(id: number): Promise<void> {
        const deleted = await this.repo.delete(id);
        if (!deleted) throw new NotFoundError(`Role permission ${id} not found`);
    }
}

function isUniqueViolation(err: unknown): boolean {
    return typeof err === 'object' && err !== null && (err as { code?: string }).code === '23505';
}

function isForeignKeyViolation(err: unknown): boolean {
    return typeof err === 'object' && err !== null && (err as { code?: string }).code === '23503';
}
