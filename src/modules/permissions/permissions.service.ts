import type { Pool } from 'pg';
import { PermissionsRepository } from './permissions.repository.js';
import type { Permission, CreatePermissionBody, UpdatePermissionBody } from './permissions.types.js';
import { NotFoundError, ConflictError } from '../../errors/http-errors.js';
import { createLogger } from '../../logger/index.js';

const log = createLogger('permissions.service');

export class PermissionsService {
    private readonly repo: PermissionsRepository;

    constructor(pool: Pool) {
        this.repo = new PermissionsRepository(pool);
    }

    async getAll(): Promise<Permission[]> {
        return this.repo.findAll();
    }

    async getById(id: number): Promise<Permission> {
        const permission = await this.repo.findById(id);
        if (!permission) throw new NotFoundError(`Permission ${id} not found`);
        return permission;
    }

    async create(body: CreatePermissionBody): Promise<Permission> {
        const permissionKey = `${body.resource_name}:${body.operation}`;
        try {
            return await this.repo.create(body.resource_name, body.operation, permissionKey);
        } catch (err: unknown) {
            if (isUniqueViolation(err)) {
                throw new ConflictError(`Permission '${permissionKey}' already exists`);
            }
            log.error({ err }, 'Failed to create permission');
            throw err;
        }
    }

    async update(id: number, body: UpdatePermissionBody): Promise<Permission> {
        if (body.resource_name === undefined && body.operation === undefined) {
            return this.getById(id);
        }

        const existing = await this.repo.findById(id);
        if (!existing) throw new NotFoundError(`Permission ${id} not found`);

        const newResourceName = body.resource_name ?? existing.resource_name;
        const newOperation = body.operation ?? existing.operation;
        const newPermissionKey = `${newResourceName}:${newOperation}`;

        try {
            const updated = await this.repo.update(id, newResourceName, newOperation, newPermissionKey);
            if (!updated) throw new NotFoundError(`Permission ${id} not found`);
            return updated;
        } catch (err: unknown) {
            if (isUniqueViolation(err)) {
                throw new ConflictError(`Permission '${newPermissionKey}' already exists`);
            }
            log.error({ err }, 'Failed to update permission');
            throw err;
        }
    }

    async delete(id: number): Promise<void> {
        const deleted = await this.repo.delete(id);
        if (!deleted) throw new NotFoundError(`Permission ${id} not found`);
    }
}

function isUniqueViolation(err: unknown): boolean {
    return typeof err === 'object' && err !== null && (err as { code?: string }).code === '23505';
}