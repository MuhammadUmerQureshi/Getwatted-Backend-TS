/**
 * Service layer for the users module.
 *
 * @remarks
 * Owns the full lifecycle of an application identity, which is split
 * across two systems:
 *
 * - **Keycloak** holds the credentials, password reset workflow, and the
 *   identity record that issues JWTs.
 * - **Postgres** holds the application-domain row (role assignment,
 *   tenant scoping, profile fields).
 *
 * Every mutation here is a **two-system write** and follows a
 * compensating-action ("saga") pattern: the side with no rollback
 * (Keycloak) is touched first, and if the second write (Postgres) fails,
 * the first write is reversed. When the reversal itself fails, the
 * service logs `reconciliation_needed: true` so an out-of-band job can
 * pick it up.
 *
 * The service additionally maintains the `drivers` table side-effect:
 * a `users` row whose role is `driver` always has a paired `drivers` row,
 * inserted/removed when a role transitions in or out of `driver`.
 *
 * @packageDocumentation
 */

import type { Pool } from 'pg';
import { UsersRepository } from './users.repository.js';
import { DriversRepository } from '../drivers/drivers.repository.js';
import type { User, CreateUserBody, UpdateUserBody } from './users.types.js';
import type { JwtPayload } from '../../types/jwt.types.js';
import { NotFoundError, ConflictError, ForbiddenError } from '../../errors/http-errors.js';
import { createLogger } from '../../logger/index.js';
import { keycloakAdmin } from '../../keycloak/keycloak-admin.service.js';
import type { UpdateKeycloakUserInput, KeycloakUserAttributes } from '../../keycloak/keycloak-admin.service.js';

/**
 * Module-scoped logger. Tagging entries with `users.service` makes it
 * easy to grep user-related failures (and reconciliation flags) out of
 * the aggregated log stream.
 */
const log = createLogger('users.service');

/**
 * Business logic for the user resource.
 *
 * @remarks
 * Stateless aside from its bound repositories; safe to instantiate per
 * request. All mutation methods coordinate with Keycloak via
 * {@link keycloakAdmin} before touching Postgres.
 */
export class UsersService {
    private readonly repo: UsersRepository;
    private readonly driverRepo: DriversRepository;

    /**
     * @param pool - Request-scoped Postgres pool, normally `request.server.db`.
     */
    constructor(pool: Pool) {
        this.repo = new UsersRepository(pool);
        this.driverRepo = new DriversRepository(pool);
    }

    /**
     * List users visible to the caller.
     *
     * @param caller - Decoded JWT payload of the authenticated user.
     * @returns Every user for `super_admin`; otherwise the users belonging
     *          to the caller's company.
     *
     * @throws {@link ForbiddenError} When a non-`super_admin` caller has
     *         no `company_id` claim.
     */
    async getAll(caller: JwtPayload): Promise<User[]> {
        if (caller.user_role === 'super_admin') return this.repo.findAll();
        if (caller.company_id === undefined) throw new ForbiddenError('No company assigned');
        return this.repo.findByCompanyId(caller.company_id);
    }

    /**
     * Look up a single user by id, enforcing tenant scoping.
     *
     * @param id - UUID of the user to fetch.
     * @param caller - Decoded JWT payload of the authenticated user.
     * @returns The matching {@link User}.
     *
     * @throws {@link NotFoundError} When no row exists.
     * @throws {@link ForbiddenError} When the caller is not `super_admin`
     *         and the target user belongs to a different company. The
     *         scope check happens **after** the lookup because we need
     *         the row's `user_company_id` to compare.
     */
    async getById(id: string, caller: JwtPayload): Promise<User> {
        const user = await this.repo.findById(id);
        if (!user) throw new NotFoundError(`User ${id} not found`);
        this.enforceScope(user, caller);
        return user;
    }

    /**
     * Create a new user in both Keycloak and Postgres.
     *
     * @param body - Validated {@link CreateUserBody} payload.
     * @param caller - Decoded JWT payload of the authenticated user.
     * @returns The freshly inserted {@link User} with joined display fields.
     *
     * @remarks
     * Order of operations:
     * 1. Resolve the role id and reject the `super_admin` role.
     * 2. Enforce that non-`super_admin` callers can only target their own company.
     * 3. Create the user in Keycloak — receives back a UUID.
     * 4. Insert the Postgres row using that UUID as the primary key.
     * 5. If the role is `driver`, also insert a `drivers` row.
     *
     * If step 4 (or 5) fails, step 3 is rolled back by deleting the
     * Keycloak user. If that rollback itself fails, the failure is
     * logged with `reconciliation_needed: true`.
     *
     * @throws {@link NotFoundError} When `user_role_id` does not exist,
     *         or when the FK to role/company fails inside Postgres
     *         (`SQLSTATE 23503`).
     * @throws {@link ForbiddenError} When the body specifies the
     *         `super_admin` role, or when a non-`super_admin` caller
     *         targets a different company.
     * @throws {@link ConflictError} When the email is already taken
     *         (`SQLSTATE 23505`).
     */
    async create(body: CreateUserBody, caller: JwtPayload): Promise<User> {
        const roleName = await this.repo.findRoleNameById(body.user_role_id);
        if (!roleName) throw new NotFoundError('Role not found');

        if (roleName === 'super_admin') {
            throw new ForbiddenError('super_admin users cannot be created via this endpoint');
        }

        if (caller.user_role !== 'super_admin' && body.user_company_id !== caller.company_id) {
            throw new ForbiddenError('Cannot create user in a different company');
        }

        await this.assertCompanyEnabled(body.user_company_id, caller);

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

    /**
     * Apply a partial update to an existing user across Keycloak and Postgres.
     *
     * @param id - UUID of the user to update.
     * @param body - Subset of {@link UpdateUserBody} fields to write.
     * @param caller - Decoded JWT payload of the authenticated user.
     * @returns The updated {@link User} row, or — when nothing meaningful
     *          remains in `body` after stripping restricted fields — the
     *          existing row unchanged.
     *
     * @remarks
     * Order of operations:
     * 1. Look up the existing row and enforce tenant scoping.
     * 2. Strip `user_role_id` / `user_company_id` from `body` for
     *    non-`super_admin` callers (silent privilege fence).
     * 3. Resolve a new role name if the role is being changed.
     * 4. Build a Keycloak update from the relevant fields and apply it
     *    if anything would change.
     * 5. Apply the Postgres update.
     * 6. If the role transitioned in or out of `driver`, insert/remove
     *    the matching `drivers` row.
     *
     * If step 5 (or 6) fails, the Keycloak update from step 4 is
     * reverted using a snapshot of the original Keycloak fields. When
     * that revert itself fails, the failure is logged with
     * `reconciliation_needed: true`.
     *
     * @throws {@link NotFoundError} When the user id does not exist, or
     *         when a referenced role does not exist, or when the
     *         Postgres FK violation surfaces (`SQLSTATE 23503`).
     * @throws {@link ForbiddenError} When the caller is not `super_admin`
     *         and the target user is in a different company.
     * @throws {@link ConflictError} When the new email collides with an
     *         existing user (`SQLSTATE 23505`).
     */
    async update(id: string, body: UpdateUserBody, caller: JwtPayload): Promise<User> {
        const existing = await this.repo.findById(id);
        if (!existing) throw new NotFoundError(`User ${id} not found`);
        this.enforceScope(existing, caller);

        if (existing.user_company_id !== null) {
            await this.assertCompanyEnabled(existing.user_company_id, caller);
        }

        if (caller.user_role !== 'super_admin') {
            delete body.user_role_id;
            delete body.user_company_id;
        }

        if (body.user_company_id !== undefined && body.user_company_id !== existing.user_company_id) {
            await this.assertCompanyEnabled(body.user_company_id, caller);
        }

        if (Object.keys(body).length === 0) return existing;

        let newRoleName: string | null = null;
        if (body.user_role_id !== undefined) {
            newRoleName = await this.repo.findRoleNameById(body.user_role_id);
            if (!newRoleName) throw new NotFoundError('Role not found');
            if (newRoleName === 'super_admin') {
                throw new ForbiddenError('Users cannot be promoted to super_admin via this endpoint');
            }
            if (existing.user_role_name === 'super_admin') {
                throw new ForbiddenError('super_admin role cannot be changed via this endpoint');
            }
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

    /**
     * Delete a user from Keycloak and Postgres.
     *
     * @param id - UUID of the user to delete.
     * @param caller - Decoded JWT payload of the authenticated user.
     * @returns Resolves with no value on success.
     *
     * @remarks
     * Keycloak is deleted first; if it returns NotFound the deletion is
     * treated as already-applied and the Postgres delete proceeds anyway
     * (safe because both ids are the same UUID — there is nothing to
     * resurrect).
     *
     * If Postgres delete fails after Keycloak succeeded, the failure is
     * logged with `reconciliation_needed: true` because we now have a
     * Postgres row pointing at a Keycloak id that no longer exists.
     *
     * @throws {@link NotFoundError} When no Postgres row matched the id.
     * @throws {@link ForbiddenError} When the caller is not `super_admin`
     *         and the target user is in a different company.
     */
    async delete(id: string, caller: JwtPayload): Promise<void> {
        const existing = await this.repo.findById(id);
        if (!existing) throw new NotFoundError(`User ${id} not found`);
        this.enforceScope(existing, caller);

        if (existing.user_company_id !== null) {
            await this.assertCompanyEnabled(existing.user_company_id, caller);
        }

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

    /**
     * Throw {@link ForbiddenError} unless the caller may act on `target`.
     *
     * @param target - The target user row.
     * @param caller - Decoded JWT payload of the authenticated caller.
     *
     * @remarks
     * `super_admin` can touch any user. Every other role is restricted
     * to users whose `user_company_id` matches their own.
     */
    private enforceScope(target: User, caller: JwtPayload): void {
        if (caller.user_role === 'super_admin') return;
        if (target.user_company_id !== caller.company_id) throw new ForbiddenError('Access denied to this user');
    }

    /**
     * Reject a mutation when its target company is disabled.
     *
     * @param companyId - Target tenant for the operation.
     * @param caller - Decoded JWT payload of the authenticated caller.
     *
     * @remarks
     * `super_admin` is exempt so they can still recover or clean up users
     * stranded in a disabled tenant. Reads (`getAll`/`getById`) deliberately
     * do not call this — the rule only blocks create/update/delete.
     *
     * @throws {@link NotFoundError} When the company id does not exist.
     * @throws {@link ForbiddenError} When the company exists but is disabled.
     */
    private async assertCompanyEnabled(companyId: number, caller: JwtPayload): Promise<void> {
        if (caller.user_role === 'super_admin') return;
        const enabled = await this.repo.findCompanyEnabledById(companyId);
        if (enabled === null) throw new NotFoundError(`Company ${companyId} not found`);
        if (!enabled) throw new ForbiddenError(`Company ${companyId} is disabled`);
    }
}

/**
 * Detect a Postgres unique-constraint violation.
 *
 * @param err - The unknown error caught from a repository call.
 * @returns `true` when `err.code === '23505'`.
 */
function isUniqueViolation(err: unknown): boolean {
    return typeof err === 'object' && err !== null && (err as { code?: string }).code === '23505';
}

/**
 * Detect a Postgres foreign-key violation.
 *
 * @param err - The unknown error caught from a repository call.
 * @returns `true` when `err.code === '23503'`.
 */
function isForeignKeyViolation(err: unknown): boolean {
    return typeof err === 'object' && err !== null && (err as { code?: string }).code === '23503';
}