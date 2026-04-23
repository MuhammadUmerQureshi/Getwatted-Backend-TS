import type { Pool } from 'pg';
import { UsersRepository } from './users.repository.js';
import { DriversRepository } from '../drivers/drivers.repository.js';
import type { User, CreateUserBody, UpdateUserBody } from './users.types.js';
import type { JwtPayload } from '../../types/jwt.types.js';
import { NotFoundError, ConflictError, ForbiddenError } from '../../errors/http-errors.js';
import { createLogger } from '../../logger/index.js';

const log = createLogger('users.service');

export class UsersService {
    private readonly repo: UsersRepository;
    private readonly driverRepo: DriversRepository;

    constructor(pool: Pool) {
        this.repo = new UsersRepository(pool);
        this.driverRepo = new DriversRepository(pool);
    }

    async getAll(caller: JwtPayload): Promise<User[]> {
        if (caller.user_role === 'super_admin') return this.repo.findAll();
        if (caller.company_id === null) throw new ForbiddenError('No company assigned');
        return this.repo.findByCompanyId(caller.company_id);
    }

    async getById(id: string, caller: JwtPayload): Promise<User> {
        const user = await this.repo.findById(id);
        if (!user) throw new NotFoundError(`User ${id} not found`);
        this.enforceScope(user, caller);
        return user;
    }

    async create(body: CreateUserBody, caller: JwtPayload): Promise<User> {
        const companyId = caller.user_role === 'super_admin'
            ? (body.user_company_id ?? null)
            : caller.company_id;

        const roleName = await this.repo.findRoleNameById(body.user_role_id);
        if (!roleName) throw new NotFoundError('Role not found');

        try {
            const user = await this.repo.create(
                body.user_role_id,
                companyId,
                body.user_first_name,
                body.user_last_name,
                body.user_email,
                body.user_phone
            );

            if (roleName === 'driver') {
                await this.driverRepo.create(user.user_id);
            }

            return user;
        } catch (err: unknown) {
            if (isUniqueViolation(err)) throw new ConflictError('User with this email already exists');
            if (isForeignKeyViolation(err)) throw new NotFoundError('Role or company not found');
            log.error({ err }, 'Failed to create user');
            throw err;
        }
    }

    async update(id: string, body: UpdateUserBody, caller: JwtPayload): Promise<User> {
        const existing = await this.repo.findById(id);
        if (!existing) throw new NotFoundError(`User ${id} not found`);
        this.enforceScope(existing, caller);

        if (caller.user_role !== 'super_admin') {
            delete body.user_role_id;
            delete body.user_company_id;
        }

        if (Object.keys(body).length === 0) return existing;

        try {
            const updated = await this.repo.update(id, body);
            if (!updated) throw new NotFoundError(`User ${id} not found`);

            if (body.user_role_id !== undefined) {
                const oldRoleName = existing.user_role_name;
                const newRoleName = await this.repo.findRoleNameById(body.user_role_id);

                if (oldRoleName === 'driver' && newRoleName !== 'driver') {
                    await this.driverRepo.deleteByUserId(id);
                } else if (oldRoleName !== 'driver' && newRoleName === 'driver') {
                    await this.driverRepo.create(id);
                }
            }

            return updated;
        } catch (err: unknown) {
            if (isUniqueViolation(err)) throw new ConflictError('User with this email already exists');
            if (isForeignKeyViolation(err)) throw new NotFoundError('Role or company not found');
            log.error({ err }, 'Failed to update user');
            throw err;
        }
    }

    async delete(id: string, caller: JwtPayload): Promise<void> {
        const existing = await this.repo.findById(id);
        if (!existing) throw new NotFoundError(`User ${id} not found`);
        this.enforceScope(existing, caller);

        const deleted = await this.repo.delete(id);
        if (!deleted) throw new NotFoundError(`User ${id} not found`);
    }

    private enforceScope(target: User, caller: JwtPayload): void {
        if (caller.user_role === 'super_admin') return;
        if (target.user_company_id !== caller.company_id) throw new ForbiddenError('Access denied to this user');
    }
}

function isUniqueViolation(err: unknown): boolean {
    return typeof err === 'object' && err !== null && (err as { code?: string }).code === '23505';
}

function isForeignKeyViolation(err: unknown): boolean {
    return typeof err === 'object' && err !== null && (err as { code?: string }).code === '23503';
}