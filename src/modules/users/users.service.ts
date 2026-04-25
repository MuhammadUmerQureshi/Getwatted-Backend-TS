import type { Pool } from 'pg';
import { UsersRepository } from './users.repository.js';
import { DriversRepository } from '../drivers/drivers.repository.js';
import type { User, CreateUserBody, UpdateUserBody } from './users.types.js';
import type { JwtPayload } from '../../types/jwt.types.js';
import { NotFoundError, ConflictError, ForbiddenError } from '../../errors/http-errors.js';
import { createLogger } from '../../logger/index.js';
import { keycloakAdmin } from '../../keycloak/keycloak-admin.service.js';
import type { UpdateKeycloakUserInput, KeycloakUserAttributes } from '../../keycloak/keycloak-admin.service.js';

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
        if (caller.company_id === undefined) throw new ForbiddenError('No company assigned');
        return this.repo.findByCompanyId(caller.company_id);
    }

    async getById(id: string, caller: JwtPayload): Promise<User> {
        const user = await this.repo.findById(id);
        if (!user) throw new NotFoundError(`User ${id} not found`);
        this.enforceScope(user, caller);
        return user;
    }

    async create(body: CreateUserBody, caller: JwtPayload): Promise<User> {
        const roleName = await this.repo.findRoleNameById(body.user_role_id);
        if (!roleName) throw new NotFoundError('Role not found');

        if (roleName === 'super_admin') {
            throw new ForbiddenError('super_admin users cannot be created via this endpoint');
        }

        if (caller.user_role !== 'super_admin' && body.user_company_id !== caller.company_id) {
            throw new ForbiddenError('Cannot create user in a different company');
        }

        const companyId = body.user_company_id;

        const keycloakId = await keycloakAdmin.createUser({
            email: body.user_email,
            firstName: body.user_first_name,
            lastName: body.user_last_name,
            password: body.password,
            attributes: {
                user_role: roleName,
                company_id: companyId,
            },
        });

        try {
            const user = await this.repo.create(
                keycloakId,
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
            try {
                await keycloakAdmin.deleteUser(keycloakId);
            } catch (cleanupErr) {
                log.error(
                    { cleanupErr, keycloakId, reconciliation_needed: true },
                    'Failed to roll back Keycloak user after Postgres insert failed'
                );
            }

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

        let newRoleName: string | null = null;
        if (body.user_role_id !== undefined) {
            newRoleName = await this.repo.findRoleNameById(body.user_role_id);
            if (!newRoleName) throw new NotFoundError('Role not found');
        }

        const kcUpdate: UpdateKeycloakUserInput = {};
        if (body.user_first_name !== undefined) kcUpdate.firstName = body.user_first_name;
        if (body.user_last_name !== undefined) kcUpdate.lastName = body.user_last_name;
        if (body.user_email !== undefined) kcUpdate.email = body.user_email;
        const kcAttrs: KeycloakUserAttributes = {};
        if (newRoleName !== null) kcAttrs.user_role = newRoleName;
        if (body.user_company_id !== undefined) kcAttrs.company_id = body.user_company_id;
        if (Object.keys(kcAttrs).length > 0) kcUpdate.attributes = kcAttrs;

        const needsKeycloakUpdate = Object.keys(kcUpdate).length > 0;

        const revertSnapshot: UpdateKeycloakUserInput = {
            firstName: existing.user_first_name ?? undefined,
            lastName: existing.user_last_name ?? undefined,
            email: existing.user_email ?? undefined,
            attributes: {
                user_role: existing.user_role_name,
                company_id: existing.user_company_id,
            },
        };

        if (needsKeycloakUpdate) {
            await keycloakAdmin.updateUser(id, kcUpdate);
        }

        try {
            const updated = await this.repo.update(id, body);
            if (!updated) throw new NotFoundError(`User ${id} not found`);

            if (body.user_role_id !== undefined) {
                const oldRoleName = existing.user_role_name;
                if (oldRoleName === 'driver' && newRoleName !== 'driver') {
                    await this.driverRepo.deleteByUserId(id);
                } else if (oldRoleName !== 'driver' && newRoleName === 'driver') {
                    await this.driverRepo.create(id);
                }
            }

            return updated;
        } catch (err: unknown) {
            if (needsKeycloakUpdate) {
                try {
                    await keycloakAdmin.updateUser(id, revertSnapshot);
                } catch (revertErr) {
                    log.error(
                        { revertErr, id, reconciliation_needed: true },
                        'Failed to revert Keycloak user after Postgres update failed'
                    );
                }
            }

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

        try {
            await keycloakAdmin.deleteUser(id);
        } catch (err) {
            if (!(err instanceof NotFoundError)) throw err;
            log.warn({ id }, 'User to delete not found in Keycloak; proceeding with Postgres delete');
        }

        try {
            const deleted = await this.repo.delete(id);
            if (!deleted) throw new NotFoundError(`User ${id} not found`);
        } catch (err) {
            log.error(
                { err, id, reconciliation_needed: true },
                'Deleted Keycloak user but failed to delete Postgres row'
            );
            throw err;
        }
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