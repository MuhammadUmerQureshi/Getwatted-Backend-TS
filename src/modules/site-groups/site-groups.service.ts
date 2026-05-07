/**
 * Service layer for the site-groups module.
 *
 * @remarks
 * Owns business logic for the site-group resource: tenant scoping,
 * the manager-role visibility wrinkle, and translating Postgres error
 * codes (unique violation, foreign-key violation) into the project's
 * domain error hierarchy.
 *
 * Site groups are tenant-scoped via `sites_group_company_id`; the
 * {@link SiteGroupsService.enforceScope} helper compares the row's
 * company against the caller's JWT `company_id` (with a `super_admin`
 * escape hatch), matching the shape used by
 * {@link ../companies/companies.service.js | CompaniesService}.
 *
 * On top of tenant scoping, the read paths also honour the
 * `manager` role: callers with `user_role === 'manager'` see only the
 * groups they are explicitly assigned to in the
 * `sites_group_managers` join table, not every group in their tenant.
 *
 * Foreign-key violations on `INSERT` / `UPDATE` (when
 * `sites_group_company_id` references a non-existent company) are
 * surfaced as **404 Not Found** rather than 409 — the natural reading
 * is "the company you pointed at doesn't exist", not "this resource
 * has dependents". On `DELETE`, the same SQLSTATE means "this group
 * still has associated sites" and is surfaced as **409 Conflict**.
 * Both cases are dispatched through {@link mapDbError}.
 *
 * Controllers delegate to a fresh {@link SiteGroupsService} instance
 * per request, constructed with the request-scoped `pg.Pool` so the
 * underlying repository inherits the same connection pool.
 *
 * @packageDocumentation
 */

import type { Pool } from 'pg';
import { SiteGroupsRepository } from './site-groups.repository.js';
import type { SiteGroup, CreateSiteGroup, UpdateSiteGroup } from './site-groups.types.js';
import type { JwtPayload } from '../../types/jwt.types.js';
import { NotFoundError, ForbiddenError, BadRequestError } from '../../errors/http-errors.js';
import { mapDbError } from '../../errors/db-error-mapper.js';
import { createLogger } from '../../logger/index.js';

/**
 * Module-scoped logger. Tagging entries with `site-groups.service`
 * makes it easy to grep site-group failures out of the aggregated
 * log stream.
 */
const log = createLogger('site-groups.service');

/**
 * Business logic for the site-group resource.
 *
 * @remarks
 * Stateless aside from its bound {@link SiteGroupsRepository}; safe to
 * instantiate per request. All read methods enforce tenant scoping
 * through {@link SiteGroupsService.enforceScope}, with an extra
 * manager-assignment check on the read paths.
 */
export class SiteGroupsService {
    private readonly repo: SiteGroupsRepository;

    /**
     * @param pool - Request-scoped Postgres pool, normally `request.server.db`.
     */
    constructor(pool: Pool) {
        this.repo = new SiteGroupsRepository(pool);
    }

    /**
     * List site groups visible to the caller.
     *
     * @param caller - The authenticated user (from `request.user`).
     * @returns A role-filtered list of site groups: every group for
     *          super-admins; the assigned groups for managers; the
     *          tenant's groups for everyone else.
     *
     * @throws {@link ForbiddenError} When a non-super-admin caller has
     *         no `company_id` claim and therefore no tenant to scope by.
     */
    async getAll(caller: JwtPayload): Promise<SiteGroup[]> {
        if (caller.user_role === 'super_admin') return this.repo.findAll();
        if (caller.company_id === undefined) throw new ForbiddenError('No company assigned');
        if (caller.user_role === 'manager') return this.repo.findByManagerUserId(caller.sub);
        return this.repo.findByCompanyId(caller.company_id);
    }

    /**
     * Look up a single site group by id.
     *
     * @param id - `sites_group_id` requested in the URL.
     * @param caller - The authenticated user (from `request.user`).
     * @returns The matching {@link SiteGroup}.
     *
     * @throws {@link NotFoundError} When the row does not exist.
     * @throws {@link ForbiddenError} When a manager is not assigned to
     *         the group, or when a non-manager non-super-admin tries to
     *         read a group from another tenant.
     *
     * @remarks
     * Managers go through an explicit `isManagerAssignedToGroup` check
     * rather than the company-id-based `enforceScope`, because a
     * manager may legitimately be assigned to groups outside their own
     * tenant (cross-tenant management is allowed by design).
     */
    async getById(id: number, caller: JwtPayload): Promise<SiteGroup> {
        const group = await this.repo.findById(id);
        if (!group) throw new NotFoundError(`Site group ${id} not found`);
        if (caller.user_role === 'manager') {
            const assigned = await this.repo.isManagerAssignedToGroup(caller.sub, id);
            if (!assigned) throw new ForbiddenError('Access denied to this site group');
        } else {
            this.enforceScope(group, caller);
        }
        return group;
    }

    /**
     * Create a new site group.
     *
     * @param body - Validated {@link CreateSiteGroup} payload.
     * @param caller - The authenticated user (from `request.user`).
     * @returns The freshly inserted {@link SiteGroup}.
     *
     * @throws {@link BadRequestError} When a super-admin caller omits
     *         `sites_group_company_id` (super-admins must specify the
     *         target tenant explicitly).
     * @throws {@link ConflictError} When a group with the same
     *         `sites_group_name` already exists in the chosen tenant.
     *         Translation handled by {@link mapDbError} (Postgres
     *         unique violation `23505`).
     * @throws {@link NotFoundError} When `sites_group_company_id`
     *         references a non-existent company. Translation handled
     *         by {@link mapDbError} (Postgres foreign-key violation
     *         `23503`, mapped via `notFound.foreignKey`).
     *
     * @remarks
     * For non-super-admin callers, the body's
     * `sites_group_company_id` is ignored and the caller's JWT
     * `company_id` is used instead. This prevents cross-tenant
     * creation by tampering with the body.
     */
    async create(body: CreateSiteGroup, caller: JwtPayload): Promise<SiteGroup> {
        let companyId: number;
        if (caller.user_role === 'super_admin') {
            if (body.sites_group_company_id == null) {
                throw new BadRequestError('sites_group_company_id is required for super_admin');
            }
            companyId = body.sites_group_company_id;
        } else {
            companyId = caller.company_id!;
        }

        try {
            return await this.repo.create(companyId, body.sites_group_name, body.sites_group_enabled);
        } catch (err: unknown) {
            log.error({ err }, 'Failed to create site group');
            mapDbError(err, {
                resource: 'Site group',
                conflict: { unique: 'A site group with this name already exists in this company' },
                notFound: { foreignKey: 'Company not found' },
            });
        }
    }

    /**
     * Apply a partial update to an existing site group.
     *
     * @param id - `sites_group_id` of the row to update.
     * @param body - Subset of {@link UpdateSiteGroup} fields to write.
     * @param caller - The authenticated user (from `request.user`).
     * @returns The updated {@link SiteGroup} row, or — when `body` has
     *          no remaining fields after the super-admin strip — the
     *          existing row unchanged.
     *
     * @throws {@link NotFoundError} When the row does not exist, or
     *         when `sites_group_company_id` references a non-existent
     *         company.
     * @throws {@link ForbiddenError} When the caller is not a
     *         super-admin and the group belongs to another tenant.
     * @throws {@link ConflictError} When renaming the group collides
     *         with another group in the same tenant.
     *
     * @remarks
     * For non-super-admin callers, `sites_group_company_id` is stripped
     * from the body **before** the SQL UPDATE so a manager or admin
     * cannot move a group between tenants by tampering with the body.
     * The body parameter is mutated by this strip; callers should not
     * reuse it after the call.
     */
    async update(id: number, body: UpdateSiteGroup, caller: JwtPayload): Promise<SiteGroup> {
        const existing = await this.repo.findById(id);
        if (!existing) throw new NotFoundError(`Site group ${id} not found`);
        this.enforceScope(existing, caller);

        if (caller.user_role !== 'super_admin') {
            delete body.sites_group_company_id;
        }

        if (Object.keys(body).length === 0) return existing;

        let updated: SiteGroup | null;
        try {
            updated = await this.repo.update(id, body);
        } catch (err: unknown) {
            log.error({ err }, 'Failed to update site group');
            mapDbError(err, {
                resource: 'Site group',
                conflict: { unique: 'A site group with this name already exists in this company' },
                notFound: { foreignKey: 'Company not found' },
            });
        }
        if (!updated) throw new NotFoundError(`Site group ${id} not found`);
        return updated;
    }

    /**
     * Delete a site group.
     *
     * @param id - `sites_group_id` of the row to remove.
     * @param caller - The authenticated user (from `request.user`).
     * @returns Resolves with no value on success.
     *
     * @throws {@link NotFoundError} When no row matched the supplied id.
     * @throws {@link ForbiddenError} When the caller is not a
     *         super-admin and the group belongs to another tenant.
     * @throws {@link ConflictError} When dependent rows in `sites`
     *         still reference the group. Translation handled by
     *         {@link mapDbError} (Postgres foreign-key violation
     *         `23503`); the caller must reassign or remove those sites
     *         first.
     */
    async delete(id: number, caller: JwtPayload): Promise<void> {
        const existing = await this.repo.findById(id);
        if (!existing) throw new NotFoundError(`Site group ${id} not found`);
        this.enforceScope(existing, caller);

        let deleted: boolean;
        try {
            deleted = await this.repo.delete(id);
        } catch (err: unknown) {
            log.error({ err }, 'Failed to delete site group');
            mapDbError(err, {
                resource: 'Site group',
                conflict: { foreignKey: 'Site group has associated sites and cannot be deleted' },
            });
        }
        if (!deleted) throw new NotFoundError(`Site group ${id} not found`);
    }

    /**
     * Tenant-scope guard.
     *
     * @param target - The site-group row the caller is trying to act on.
     * @param caller - The authenticated user (from `request.user`).
     *
     * @throws {@link ForbiddenError} When the caller is not a
     *         `super_admin` and the group's `sites_group_company_id`
     *         does not match the caller's `company_id` claim.
     *
     * @remarks
     * `super_admin` can touch any group. Used by the write paths and
     * by the non-manager branch of `getById`. Manager-role read access
     * is checked separately via `isManagerAssignedToGroup`.
     */
    private enforceScope(target: SiteGroup, caller: JwtPayload): void {
        if (caller.user_role === 'super_admin') return;
        if (target.sites_group_company_id !== caller.company_id) {
            throw new ForbiddenError('Access denied to this site group');
        }
    }
}
