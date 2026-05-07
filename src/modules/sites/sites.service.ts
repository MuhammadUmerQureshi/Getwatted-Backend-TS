/**
 * Service layer for the sites module.
 *
 * @remarks
 * Owns all business logic for the site resource: tenant scoping, the
 * manager-role visibility wrinkle on the read paths, the
 * site-group-belongs-to-company invariant on the write paths, and
 * translating Postgres error codes (unique violation, foreign-key
 * violation) into the project's domain error hierarchy.
 *
 * Sites are tenant-scoped via `site_company_id`; the
 * {@link SitesService.enforceScope} helper compares the row's company
 * against the caller's JWT `company_id` (with a `super_admin` escape
 * hatch), matching the shape used by
 * {@link ../companies/companies.service.js | CompaniesService}.
 *
 * On top of tenant scoping, the read paths also honour the `manager`
 * role: callers with `user_role === 'manager'` see only the sites whose
 * site-group they are explicitly assigned to in the
 * `sites_group_managers` join table, not every site in their tenant.
 *
 * Foreign-key violations on `INSERT` / `UPDATE` (when `site_group_id` or
 * `site_company_id` references a non-existent row) are surfaced as
 * **404 Not Found** rather than 409 — the natural reading is "the thing
 * you pointed at doesn't exist", not "this resource has dependents". On
 * `DELETE`, the same SQLSTATE means "this site still has dependent
 * rows" (e.g. chargers) and is surfaced as **409 Conflict**. Both cases
 * are dispatched through {@link mapDbError}.
 *
 * Controllers delegate to a fresh {@link SitesService} instance per
 * request, constructed with the request-scoped `pg.Pool` so the
 * underlying repository inherits the same connection pool.
 *
 * @packageDocumentation
 */

import type { Pool } from 'pg';
import { SitesRepository } from './sites.repository.js';
import type { Site, CreateSite, UpdateSite } from './sites.types.js';
import type { JwtPayload } from '../../types/jwt.types.js';
import { NotFoundError, ForbiddenError, BadRequestError } from '../../errors/http-errors.js';
import { mapDbError } from '../../errors/db-error-mapper.js';
import { createLogger } from '../../logger/index.js';

/**
 * Module-scoped logger. Tagging entries with `sites.service` makes it
 * easy to grep site-related failures out of the aggregated log stream.
 */
const log = createLogger('sites.service');

/**
 * Business logic for the site resource.
 *
 * @remarks
 * Stateless aside from its bound {@link SitesRepository}; safe to
 * instantiate per request. All write methods translate database-level
 * errors into the project's HTTP error hierarchy so controllers can rely
 * on consistent error semantics.
 */
export class SitesService {
    private readonly repo: SitesRepository;

    /**
     * @param pool - Request-scoped Postgres pool, normally `request.server.db`.
     */
    constructor(pool: Pool) {
        this.repo = new SitesRepository(pool);
    }

    /**
     * List sites visible to the caller.
     *
     * @param caller - The authenticated user (from `request.user`).
     * @returns A role-filtered list of sites: every site for super-admins;
     *          the assigned sites for managers; the tenant's sites for
     *          everyone else.
     *
     * @throws {@link ForbiddenError} When a non-super-admin caller has no
     *         `company_id` claim and therefore no tenant to scope by.
     */
    async getAll(caller: JwtPayload): Promise<Site[]> {
        if (caller.user_role === 'super_admin') return this.repo.findAll();
        if (caller.company_id === undefined) throw new ForbiddenError('No company assigned');
        if (caller.user_role === 'manager') return this.repo.findByManagerUserId(caller.sub);
        return this.repo.findByCompanyId(caller.company_id);
    }

    /**
     * Look up a single site by id.
     *
     * @param id - `site_id` requested in the URL.
     * @param caller - The authenticated user (from `request.user`).
     * @returns The matching {@link Site}.
     *
     * @throws {@link NotFoundError} When the row does not exist.
     * @throws {@link ForbiddenError} When a manager is not assigned to
     *         the site's group, or when a non-manager non-super-admin
     *         tries to read a site from another tenant.
     *
     * @remarks
     * Managers go through an explicit `isManagerAssignedToSite` check
     * rather than the company-id-based `enforceScope`, because a
     * manager may legitimately be assigned to sites outside their own
     * tenant (cross-tenant management is allowed by design).
     */
    async getById(id: number, caller: JwtPayload): Promise<Site> {
        const site = await this.repo.findById(id);
        if (!site) throw new NotFoundError(`Site ${id} not found`);
        if (caller.user_role === 'manager') {
            const assigned = await this.repo.isManagerAssignedToSite(caller.sub, id);
            if (!assigned) throw new ForbiddenError('Access denied to this site');
        } else {
            this.enforceScope(site, caller);
        }
        return site;
    }

    /**
     * Create a new site.
     *
     * @param body - Validated {@link CreateSite} payload.
     * @param caller - The authenticated user (from `request.user`).
     * @returns The freshly inserted {@link Site}, with the joined
     *          `company_name` and `sites_group_name` already populated.
     *
     * @throws {@link BadRequestError} When a super-admin caller omits
     *         `site_company_id` (super-admins must specify the target
     *         tenant explicitly), or when the supplied
     *         `site_group_id` belongs to a different company than the
     *         site is being created for.
     * @throws {@link NotFoundError} When the supplied `site_group_id`
     *         does not exist, or when {@link mapDbError} translates a
     *         foreign-key violation against `site_company_id` /
     *         `site_group_id` to a 404 via `notFound.foreignKey`.
     * @throws {@link ConflictError} When a site with the same
     *         `site_name` already exists in the chosen tenant.
     *         Translation handled by {@link mapDbError} (Postgres
     *         unique violation `23505`).
     *
     * @remarks
     * For non-super-admin callers, the body's `site_company_id` is
     * ignored and the caller's JWT `company_id` is used instead. This
     * prevents cross-tenant creation by tampering with the body.
     *
     * The `site_group_id`-belongs-to-company invariant is checked
     * explicitly via {@link SitesService.assertGroupBelongsToCompany}
     * before the INSERT runs so that a clear 400 / 404 surfaces rather
     * than a generic FK violation.
     */
    async create(body: CreateSite, caller: JwtPayload): Promise<Site> {
        let companyId: number;
        if (caller.user_role === 'super_admin') {
            if (body.site_company_id == null) throw new BadRequestError('site_company_id is required for super_admin');
            companyId = body.site_company_id;
        } else {
            companyId = caller.company_id!;
        }

        await this.assertGroupBelongsToCompany(body.site_group_id, companyId);

        try {
            return await this.repo.create(companyId, body);
        } catch (err: unknown) {
            log.error({ err }, 'Failed to create site');
            mapDbError(err, {
                resource: 'Site',
                conflict: { unique: 'A site with this name already exists in this company' },
                notFound: { foreignKey: 'Referenced resource not found' },
            });
        }
    }

    /**
     * Apply a partial update to an existing site.
     *
     * @param id - `site_id` of the row to update.
     * @param body - Subset of {@link UpdateSite} fields to write.
     * @param caller - The authenticated user (from `request.user`).
     * @returns The updated {@link Site} row, or — when `body` has no
     *          remaining fields after the super-admin strip — the
     *          existing row unchanged.
     *
     * @throws {@link NotFoundError} When the row does not exist before or
     *         after the update, or when {@link mapDbError} translates a
     *         foreign-key violation against `site_company_id` /
     *         `site_group_id` to a 404.
     * @throws {@link ForbiddenError} When the caller is not a super-admin
     *         and the site belongs to another tenant.
     * @throws {@link ConflictError} When renaming the site collides with
     *         another site in the same tenant.
     * @throws {@link BadRequestError} When a re-pointed `site_group_id`
     *         belongs to a different company than the site's current
     *         (or newly chosen) tenant.
     *
     * @remarks
     * For non-super-admin callers, `site_company_id` is stripped from
     * the body **before** the SQL UPDATE so a manager or admin cannot
     * move a site between tenants by tampering with the body. The body
     * parameter is mutated by this strip; callers should not reuse it
     * after the call.
     *
     * When `site_group_id` is being changed, the
     * group-belongs-to-company invariant is re-checked against the
     * effective tenant (the new `site_company_id` for super-admins, or
     * the row's existing `site_company_id` otherwise).
     */
    async update(id: number, body: UpdateSite, caller: JwtPayload): Promise<Site> {
        const existing = await this.repo.findById(id);
        if (!existing) throw new NotFoundError(`Site ${id} not found`);
        this.enforceScope(existing, caller);

        if (caller.user_role !== 'super_admin') {
            delete body.site_company_id;
        }

        if (body.site_group_id !== undefined) {
            const effectiveCompanyId = body.site_company_id ?? existing.site_company_id;
            await this.assertGroupBelongsToCompany(body.site_group_id, effectiveCompanyId);
        }

        if (Object.keys(body).length === 0) return existing;

        let updated: Site | null;
        try {
            updated = await this.repo.update(id, body);
        } catch (err: unknown) {
            log.error({ err }, 'Failed to update site');
            mapDbError(err, {
                resource: 'Site',
                conflict: { unique: 'A site with this name already exists in this company' },
                notFound: { foreignKey: 'Referenced resource not found' },
            });
        }
        if (!updated) throw new NotFoundError(`Site ${id} not found`);
        return updated;
    }

    /**
     * Delete a site.
     *
     * @param id - `site_id` of the row to remove.
     * @param caller - The authenticated user (from `request.user`).
     * @returns Resolves with no value on success.
     *
     * @throws {@link NotFoundError} When no row matched the supplied id.
     * @throws {@link ForbiddenError} When the caller is not a super-admin
     *         and the site belongs to another tenant.
     * @throws {@link ConflictError} When dependent rows (e.g. chargers,
     *         charging sessions) still reference the site. Translation
     *         handled by {@link mapDbError} (Postgres foreign-key
     *         violation `23503`); the caller must reassign or remove
     *         those rows first.
     */
    async delete(id: number, caller: JwtPayload): Promise<void> {
        const existing = await this.repo.findById(id);
        if (!existing) throw new NotFoundError(`Site ${id} not found`);
        this.enforceScope(existing, caller);

        let deleted: boolean;
        try {
            deleted = await this.repo.delete(id);
        } catch (err: unknown) {
            log.error({ err }, 'Failed to delete site');
            mapDbError(err, {
                resource: 'Site',
                conflict: { foreignKey: 'Site has associated records and cannot be deleted' },
            });
        }
        if (!deleted) throw new NotFoundError(`Site ${id} not found`);
    }

    /**
     * Tenant-scope guard.
     *
     * @param target - The site row the caller is trying to act on.
     * @param caller - The authenticated user (from `request.user`).
     *
     * @throws {@link ForbiddenError} When the caller is not a
     *         `super_admin` and the row's `site_company_id` does not
     *         match the caller's `company_id` claim.
     *
     * @remarks
     * `super_admin` can touch any site. Used by the write paths and by
     * the non-manager branch of `getById`. Manager-role read access is
     * checked separately via `isManagerAssignedToSite`.
     */
    private enforceScope(target: Site, caller: JwtPayload): void {
        if (caller.user_role === 'super_admin') return;
        if (target.site_company_id !== caller.company_id) throw new ForbiddenError('Access denied to this site');
    }

    /**
     * Cross-table invariant guard: the chosen `site_group_id` must
     * belong to the same company the site is being scoped to.
     *
     * @param groupId - The `sites_group_id` from the request body.
     * @param companyId - The effective company id for the site after
     *                    the super-admin / JWT-claim resolution.
     *
     * @throws {@link NotFoundError} When the group does not exist.
     * @throws {@link BadRequestError} When the group belongs to a
     *         different company than the site is being scoped to.
     *
     * @remarks
     * Without this check, a non-super-admin could create or move a
     * site under a group that belongs to another tenant — the database
     * would still accept the row because the `sites_group_id` itself
     * is valid. Catching the mismatch here keeps tenants properly
     * isolated.
     */
    private async assertGroupBelongsToCompany(groupId: number, companyId: number): Promise<void> {
        const groupCompanyId = await this.repo.findGroupCompanyId(groupId);
        if (groupCompanyId === null) throw new NotFoundError('Site group not found');
        if (groupCompanyId !== companyId) throw new BadRequestError('Site group does not belong to the specified company');
    }
}
