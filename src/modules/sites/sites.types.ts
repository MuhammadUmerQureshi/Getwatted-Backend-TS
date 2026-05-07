/**
 * Hand-written TypeScript types for the sites module.
 *
 * @remarks
 * A **site** is a physical location belonging to a company and grouped
 * under a {@link SiteGroup} for management purposes. Chargers, in turn,
 * belong to sites. These shapes describe the data exchanged at the
 * service / repository boundary and must stay in lock-step with the JSON
 * Schemas in {@link ./sites.schema.js | sites.schema.ts}; drift between
 * the two surfaces as a 500 from response validation rather than a
 * compile-time error.
 *
 * Sites are tenant-scoped via `site_company_id` and additionally honour
 * a per-manager visibility wrinkle on the read paths: callers with
 * `user_role === 'manager'` see only the sites whose group they are
 * explicitly assigned to via `sites_group_managers`. The service layer
 * handles that distinction; types stay flat.
 *
 * @packageDocumentation
 */

/**
 * Read shape returned by every read path on the sites module.
 *
 * @remarks
 * Numeric columns stored as Postgres `NUMERIC` (`site_latitude`,
 * `site_longitude`, `site_tax_rate`) are surfaced as strings because
 * `node-postgres` does not lossily convert them to JS numbers by default.
 *
 * `company_name` and `sites_group_name` are joined from the `companies`
 * and `sites_group` tables for display convenience and are not stored
 * on `sites`.
 */
export interface Site {
    /** Surrogate primary key assigned by Postgres. */
    site_id: number;

    /** Owning tenant. */
    site_company_id: number;

    /** When `false`, the site is treated as soft-disabled by downstream services. */
    site_enabled: boolean;

    /** Display name of the site. Unique within a company. */
    site_name: string;

    /** Owning {@link SiteGroup}. */
    site_group_id: number;

    site_address: string | null;
    site_city: string | null;
    site_region: string | null;
    site_country: string | null;
    site_zip_code: string | null;

    /** Postgres `NUMERIC`; serialised as a string by `node-postgres`. */
    site_latitude: string | null;

    /** Postgres `NUMERIC`; serialised as a string by `node-postgres`. */
    site_longitude: string | null;

    /** Postgres `NUMERIC`; serialised as a string by `node-postgres`. */
    site_tax_rate: string | null;

    site_contact_name: string | null;
    site_contact_phone: string | null;
    site_contact_email: string | null;

    /** ISO-8601 timestamp of row creation. */
    created_at: string;

    /** ISO-8601 timestamp of the most recent update; refreshed by the repository on each `update`. */
    updated_at: string;

    /** Joined from `companies.company_name`. */
    company_name: string;

    /** Joined from `sites_group.sites_group_name`. */
    sites_group_name: string;
}

/**
 * Body of a `POST /sites` request, after the request envelope has been
 * unwrapped.
 *
 * @remarks
 * `site_company_id` is **super-admin-only**. For every other role the
 * service ignores any client-supplied value and stamps the row with the
 * caller's JWT `company_id` to prevent cross-tenant creation.
 *
 * The numeric coordinate / tax-rate fields accept JS numbers from the
 * client; `node-postgres` converts them to `NUMERIC` on the way in,
 * and they come back as strings on the way out (see {@link Site}).
 */
export interface CreateSite {
    site_name: string;
    site_group_id: number;
    /** Super-admin-only. Ignored for every other role. */
    site_company_id?: number;
    site_enabled?: boolean;
    site_address?: string;
    site_city?: string;
    site_region?: string;
    site_country?: string;
    site_zip_code?: string;
    site_latitude?: number;
    site_longitude?: number;
    site_tax_rate?: number;
    site_contact_name?: string;
    site_contact_phone?: string;
    site_contact_email?: string;
}

/**
 * Body of a `PUT /sites/:id` request, after the request envelope has
 * been unwrapped.
 *
 * @remarks
 * Like {@link CreateSite}, `site_company_id` is super-admin-only. The
 * service strips the field from the body for every other role *before*
 * the SQL UPDATE so a manager or admin cannot move a site between
 * tenants by tampering with the body.
 */
export interface UpdateSite {
    site_name?: string;
    site_group_id?: number;
    /** Super-admin-only. Stripped from non-super-admin requests. */
    site_company_id?: number;
    site_enabled?: boolean;
    site_address?: string;
    site_city?: string;
    site_region?: string;
    site_country?: string;
    site_zip_code?: string;
    site_latitude?: number;
    site_longitude?: number;
    site_tax_rate?: number;
    site_contact_name?: string;
    site_contact_phone?: string;
    site_contact_email?: string;
}
