/**
 * Hand-written TypeScript types for the site-group-managers module.
 *
 * @remarks
 * A **site-group-manager** is the assignment of a manager-role user to
 * a {@link SiteGroup}. The presence (and `is_active`) of a row in
 * `sites_group_managers` is what gives a manager visibility on the
 * sites that hang off the group via the read paths in the sites and
 * site-groups modules.
 *
 * These shapes describe the data exchanged at the service / repository
 * boundary and must stay in lock-step with the JSON Schemas in
 * {@link ./site-group-managers.schema.js | site-group-managers.schema.ts};
 * a mismatch surfaces as a 500 from response validation rather than a
 * compile-time error.
 *
 * @packageDocumentation
 */

/**
 * Read shape returned by every read path on the site-group-managers
 * module.
 *
 * @remarks
 * The display fields (`sites_group_name`, `company_name`,
 * `manager_first_name` / `_last_name` / `_email`) are joined from the
 * `sites_group`, `companies`, and `users` tables for client convenience
 * and are not stored on `sites_group_managers`. Manager name/email are
 * nullable because the underlying user columns are optional.
 */
export interface SiteGroupManager {
    /** Surrogate primary key assigned by Postgres. */
    sites_group_manager_id: number;

    /** Owning {@link SiteGroup}. */
    site_group_id: number;

    /** Keycloak `sub` of the assigned manager. */
    manager_user_id: string;

    /** ISO-8601 timestamp of when the assignment was created. */
    assigned_at: string;

    /** When `false`, the assignment is soft-deactivated and the manager loses visibility through this row. */
    sites_group_manager_is_active: boolean;

    /** ISO-8601 timestamp of the most recent update; refreshed on every `update`. */
    updated_at: string;

    /** Joined from `sites_group.sites_group_name`. */
    sites_group_name: string;

    /** Joined from `sites_group.sites_group_company_id`; load-bearing for tenant scoping. */
    sites_group_company_id: number;

    /** Joined from `companies.company_name`. */
    company_name: string;

    /** Joined from `users.user_first_name`. */
    manager_first_name: string | null;

    /** Joined from `users.user_last_name`. */
    manager_last_name: string | null;

    /** Joined from `users.user_email`. */
    manager_email: string | null;
}

/**
 * Body of a `POST /site-group-managers` request, after the request
 * envelope has been unwrapped.
 *
 * @remarks
 * The service additionally enforces that:
 * - Non-super-admin callers can only assign managers to groups in
 *   their own tenant (validated via
 *   `assertGroupBelongsToCompany`).
 * - The target user must already have the `manager` role (validated
 *   via `assertUserIsManager`); assigning a non-manager user to a
 *   site group is a 400.
 */
export interface CreateSiteGroupManager {
    site_group_id: number;
    /** Keycloak `sub` of the user being assigned. Must already have the `manager` role. */
    manager_user_id: string;
    /** Defaults to `true` when omitted. */
    sites_group_manager_is_active?: boolean;
}

/**
 * Body of a `PUT /site-group-managers/:id` request, after the request
 * envelope has been unwrapped.
 *
 * @remarks
 * Only the active flag can be toggled. Re-pointing the assignment to a
 * different group or user is intentionally not supported — callers
 * delete and recreate instead, which keeps the audit trail
 * (`assigned_at`) honest.
 */
export interface UpdateSiteGroupManager {
    sites_group_manager_is_active: boolean;
}
