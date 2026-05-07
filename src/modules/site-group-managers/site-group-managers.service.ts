/**
 * Service layer for the site-group-managers module.
 *
 * @remarks
 * Owns all business logic for the manager-assignment resource: the
 * tenant scoping rule, the manager-self-access rule, the cross-table
 * "group must belong to caller's company" invariant, the
 * "user must have the manager role" invariant, and translating
 * Postgres error codes into the project's domain error hierarchy.
 *
 * Tenant scoping is more nuanced here than in the simpler CRUD modules
 * because of the manager-self-access wrinkle:
 *
 * - `super_admin` → unrestricted.
 * - `manager` → can read / mutate only their **own** assignment rows
 *   (matched on `manager_user_id === sub`), regardless of which
 *   company the assignment's group belongs to.
 * - everyone else → matched on the assignment's
 *   `sites_group_company_id` against the caller's `company_id`.
 *
 * Foreign-key violations on `INSERT` (when `site_group_id` or
 * `manager_user_id` references a non-existent row) are surfaced as
 * **404 Not Found** via {@link mapDbError}'s `notFound.foreignKey`.
 * The service additionally pre-checks both invariants
 * (`assertGroupBelongsToCompany`, `assertUserIsManager`) so the
 * common cases produce more specific error messages than the FK
 * fallback.
 *
 * Controllers delegate to a fresh {@link SiteGroupManagersService}
 * instance per request, constructed with the request-scoped `pg.Pool`
 * so the underlying repository inherits the same connection pool.
 *
 * @packageDocumentation
 */

import type { Pool } from 'pg';
import { SiteGroupManagersRepository } from './site-group-managers.repository.js';
import type {
    SiteGroupManager,
    CreateSiteGroupManager,
    UpdateSiteGroupManager,
} from './site-group-managers.types.js';
import type { JwtPayload } from '../../types/jwt.types.js';
import { NotFoundError, ForbiddenError, BadRequestError } from '../../errors/http-errors.js';
import { mapDbError } from '../../errors/db-error-mapper.js';
import { createLogger } from '../../logger/index.js';

/**
 * Module-scoped logger. Tagging entries with
 * `site-group-managers.service` makes it easy to grep
 * assignment-related failures out of the aggregated log stream.
 */
const log = createLogger('site-group-managers.service');

/**
 * Business logic for the site-group-manager assignment resource.
 *
 * @remarks
 * Stateless aside from its bound {@link SiteGroupManagersRepository};
 * safe to instantiate per request. All write methods translate
 * database-level errors into the project's HTTP error hierarchy so
 * controllers can rely on consistent error semantics.
 */
export class SiteGroupManagersService {
    private readonly repo: SiteGroupManagersRepository;

    /**
     * @param pool - Request-scoped Postgres pool, normally `request.server.db`.
     */
    constructor(pool: Pool) {
        this.repo = new SiteGroupManagersRepository(pool);
    }

    /**
     * List manager assignments visible to the caller.
     *
     * @param caller - The authenticated user (from `request.user`).
     * @returns A role-filtered list of assignments: every assignment for
     *          super-admins; the caller's own active assignments for
     *          managers; the tenant's assignments for everyone else.
     *
     * @throws {@link ForbiddenError} When a non-super-admin caller has no
     *         `company_id` claim and therefore no tenant to scope by.
     */
    async getAll(caller: JwtPayload): Promise<SiteGroupManager[]> {
        if (caller.user_role === 'super_admin') return this.repo.findAll();
        if (caller.company_id === undefined) throw new ForbiddenError('No company assigned');
        if (caller.user_role === 'manager') return this.repo.findByManagerUserId(caller.sub);
        return this.repo.findByCompanyId(caller.company_id);
    }

    /**
     * Look up a single assignment by id.
     *
     * @param id - `sites_group_manager_id` requested in the URL.
     * @param caller - The authenticated user (from `request.user`).
     * @returns The matching {@link SiteGroupManager}.
     *
     * @throws {@link NotFoundError} When the row does not exist.
     * @throws {@link ForbiddenError} When the caller is a manager and
     *         the assignment is not theirs, or when a non-manager
     *         non-super-admin tries to read an assignment from another
     *         tenant.
     */
    async getById(id: number, caller: JwtPayload): Promise<SiteGroupManager> {
        const record = await this.repo.findById(id);
        if (!record) throw new NotFoundError(`Assignment ${id} not found`);
        this.enforceScope(record, caller);
        return record;
    }

    /**
     * Create a new manager assignment.
     *
     * @param body - Validated {@link CreateSiteGroupManager} payload.
     * @param caller - The authenticated user (from `request.user`).
     * @returns The freshly inserted {@link SiteGroupManager}, with the
     *          joined display fields already populated.
     *
     * @throws {@link ForbiddenError} When a non-super-admin caller has
     *         no `company_id` claim.
     * @throws {@link BadRequestError} When the supplied `site_group_id`
     *         belongs to a different company than the non-super-admin
     *         caller's, or when the supplied `manager_user_id` does not
     *         have the `manager` role.
     * @throws {@link NotFoundError} When the supplied `site_group_id`
     *         or `manager_user_id` does not exist (either via the
     *         pre-checks or via {@link mapDbError}'s `notFound.foreignKey`
     *         translation of `23503`).
     * @throws {@link ConflictError} When the `(site_group_id,
     *         manager_user_id)` pair already exists. Translation
     *         handled by {@link mapDbError} (Postgres unique violation
     *         `23505`).
     *
     * @remarks
     * Super-admins skip the group-belongs-to-caller-company check
     * because they have no implicit tenant of their own — they have to
     * pick the group on its own merits. Every caller, including
     * super-admins, must still target a user that already has the
     * `manager` role; promoting non-managers via this endpoint would
     * sidestep the user-roles workflow.
     */
    async create(body: CreateSiteGroupManager, caller: JwtPayload): Promise<SiteGroupManager> {
        if (caller.user_role !== 'super_admin') {
            if (caller.company_id === undefined) throw new ForbiddenError('No company assigned');
            await this.assertGroupBelongsToCompany(body.site_group_id, caller.company_id);
        }

        await this.assertUserIsManager(body.manager_user_id);

        try {
            return await this.repo.create(body);
        } catch (err: unknown) {
            log.error({ err }, 'Failed to create assignment');
            mapDbError(err, {
                resource: 'Assignment',
                conflict: { unique: 'Manager is already assigned to this group' },
                notFound: { foreignKey: 'Site group or user not found' },
            });
        }
    }

    /**
     * Toggle the active flag on an existing assignment.
     *
     * @param id - `sites_group_manager_id` of the row to update.
     * @param body - Validated {@link UpdateSiteGroupManager} payload.
     * @param caller - The authenticated user (from `request.user`).
     * @returns The updated {@link SiteGroupManager} row.
     *
     * @throws {@link NotFoundError} When the row does not exist before
     *         or after the update (the second check guards against a
     *         delete racing the update).
     * @throws {@link ForbiddenError} When the caller is a manager and
     *         the assignment is not theirs, or when a non-manager
     *         non-super-admin tries to mutate an assignment from
     *         another tenant.
     *
     * @remarks
     * Re-pointing an assignment to a different group or user is not
     * supported — only the active flag is mutable. This keeps the
     * `assigned_at` audit trail meaningful: a fresh
     * `(site_group_id, manager_user_id)` always implies a fresh
     * insertion timestamp.
     */
    async update(id: number, body: UpdateSiteGroupManager, caller: JwtPayload): Promise<SiteGroupManager> {
        const existing = await this.repo.findById(id);
        if (!existing) throw new NotFoundError(`Assignment ${id} not found`);
        this.enforceScope(existing, caller);

        const updated = await this.repo.update(id, body.sites_group_manager_is_active);
        if (!updated) throw new NotFoundError(`Assignment ${id} not found`);
        return updated;
    }

    /**
     * Delete an assignment.
     *
     * @param id - `sites_group_manager_id` of the row to remove.
     * @param caller - The authenticated user (from `request.user`).
     * @returns Resolves with no value on success.
     *
     * @throws {@link NotFoundError} When no row matched the supplied id.
     * @throws {@link ForbiddenError} When the caller is a manager and
     *         the assignment is not theirs, or when a non-manager
     *         non-super-admin tries to delete an assignment from
     *         another tenant.
     *
     * @remarks
     * No `mapDbError` call is needed on the delete path: there are no
     * tables that reference `sites_group_managers`, so an FK violation
     * cannot occur here.
     */
    async delete(id: number, caller: JwtPayload): Promise<void> {
        const existing = await this.repo.findById(id);
        if (!existing) throw new NotFoundError(`Assignment ${id} not found`);
        this.enforceScope(existing, caller);

        const deleted = await this.repo.delete(id);
        if (!deleted) throw new NotFoundError(`Assignment ${id} not found`);
    }

    /**
     * Combined tenant-scope + manager-self-access guard.
     *
     * @param target - The assignment row the caller is trying to act on.
     * @param caller - The authenticated user (from `request.user`).
     *
     * @throws {@link ForbiddenError} When the caller is a manager and
     *         `target.manager_user_id !== caller.sub`, or when the
     *         caller is a non-manager non-super-admin and
     *         `target.sites_group_company_id !== caller.company_id`.
     *
     * @remarks
     * Manager-self-access takes precedence over tenant scoping for
     * managers because a manager may legitimately be assigned to a
     * group in a different company (cross-tenant management is
     * allowed by design); the only thing that matters is that the
     * row belongs to *them*.
     */
    private enforceScope(target: SiteGroupManager, caller: JwtPayload): void {
        if (caller.user_role === 'super_admin') return;
        if (caller.user_role === 'manager') {
            if (target.manager_user_id !== caller.sub) throw new ForbiddenError('Access denied to this assignment');
            return;
        }
        if (target.sites_group_company_id !== caller.company_id) throw new ForbiddenError('Access denied to this assignment');
    }

    /**
     * Cross-table invariant guard: the chosen `site_group_id` must
     * belong to the caller's tenant.
     *
     * @param groupId - The `sites_group_id` from the request body.
     * @param companyId - The non-super-admin caller's JWT `company_id`.
     *
     * @throws {@link NotFoundError} When the group does not exist.
     * @throws {@link BadRequestError} When the group belongs to a
     *         different company than the caller's.
     *
     * @remarks
     * Skipped for super-admins (who specify the tenant by picking the
     * group itself). Catching the mismatch here keeps tenants properly
     * isolated and produces a clearer error than the generic FK
     * fallback in {@link mapDbError}.
     */
    private async assertGroupBelongsToCompany(groupId: number, companyId: number): Promise<void> {
        const groupCompanyId = await this.repo.findGroupCompanyId(groupId);
        if (groupCompanyId === null) throw new NotFoundError('Site group not found');
        if (groupCompanyId !== companyId) throw new BadRequestError('Site group does not belong to your company');
    }

    /**
     * Role invariant guard: the target user must already have the
     * `manager` role.
     *
     * @param userId - The `manager_user_id` from the request body.
     *
     * @throws {@link NotFoundError} When the user does not exist.
     * @throws {@link BadRequestError} When the user exists but does
     *         not have the `manager` role.
     *
     * @remarks
     * Promoting non-managers via this endpoint would sidestep the
     * user-roles workflow (and produce a manager who appears nowhere
     * in user-listing UIs that filter by role). Catching the mismatch
     * here is safer than relying on a database constraint.
     */
    private async assertUserIsManager(userId: string): Promise<void> {
        const roleName = await this.repo.findUserRoleName(userId);
        if (roleName === null) throw new NotFoundError('User not found');
        if (roleName !== 'manager') throw new BadRequestError('User is not a manager');
    }
}
