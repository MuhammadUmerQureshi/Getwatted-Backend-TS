/**
 * Hand-written TypeScript types for the site-groups module.
 *
 * @remarks
 * These interfaces describe the shapes used at the service / repository
 * boundary. They must stay in lock-step with the JSON Schemas in
 * {@link ./site-groups.schema.js | site-groups.schema.ts}; a mismatch
 * surfaces as a 500 from response validation rather than a compile-time
 * error.
 *
 * Site groups are tenant-scoped (each group belongs to a single
 * company) **and** carry a per-manager visibility wrinkle: callers with
 * `user_role === 'manager'` see only the groups they are explicitly
 * assigned to via `sites_group_managers`, not every group in their
 * tenant. The service handles that distinction; types stay flat.
 *
 * @packageDocumentation
 */

/**
 * Read shape returned by every read path on the site-groups module.
 *
 * @remarks
 * `company_name` is joined from the `companies` table for display
 * convenience and is not stored on `sites_group`.
 */
export interface SiteGroup {
    sites_group_id: number;
    sites_group_company_id: number;
    sites_group_name: string;
    sites_group_enabled: boolean;
    created_at: string;
    updated_at: string;
    /** Joined from `companies.company_name`. */
    company_name: string;
}

/**
 * Body of a `POST /site-groups` request, after the request envelope
 * has been unwrapped.
 *
 * @remarks
 * `sites_group_company_id` is **super-admin-only**. For every other
 * role the service ignores any client-supplied value and stamps the
 * group with the caller's JWT `company_id` to prevent cross-tenant
 * creation.
 */
export interface CreateSiteGroup {
    sites_group_name: string;
    sites_group_enabled?: boolean;
    /** Super-admin-only. Ignored for every other role. */
    sites_group_company_id?: number;
}

/**
 * Body of a `PUT /site-groups/:id` request, after the request envelope
 * has been unwrapped.
 *
 * @remarks
 * Like {@link CreateSiteGroup}, `sites_group_company_id` is
 * super-admin-only. The service strips the field from the body for
 * every other role *before* the SQL UPDATE so a manager or admin
 * cannot move a group between tenants by tampering with the body.
 */
export interface UpdateSiteGroup {
    sites_group_name?: string;
    sites_group_enabled?: boolean;
    /** Super-admin-only. Stripped from non-super-admin requests. */
    sites_group_company_id?: number;
}
