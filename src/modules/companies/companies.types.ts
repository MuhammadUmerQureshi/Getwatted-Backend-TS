/**
 * Type definitions for the companies module.
 *
 * @remarks
 * A **company** is the top-level tenant in the Getwatted CSMS. Every
 * non-`super_admin` user, every site, every charger, and every charging
 * session is scoped to exactly one company. These shapes mirror the
 * `companies` database table and the JSON Schemas in
 * {@link ../companies.schema.js | companies.schema.ts}; the two must stay
 * in lock-step or response validation will start emitting silent 500s.
 *
 * Field names are kept in `snake_case` to match the Postgres column names
 * so rows can be returned to clients without a re-mapping layer.
 *
 * @packageDocumentation
 */

/**
 * Full company row as stored in Postgres and returned to API clients.
 *
 * @remarks
 * Optional branding fields are nullable because they are not required at
 * creation time. `created_at` / `updated_at` are ISO-8601 timestamp strings
 * (Postgres `timestamptz` serialised by `node-postgres`).
 */
export interface Company {
    /** Surrogate primary key assigned by Postgres. */
    company_id: number;

    /** Display name of the tenant. Unique across the `companies` table. */
    company_name: string;

    /** When `false`, the tenant is treated as soft-disabled by downstream services. */
    company_enabled: boolean;

    /** Optional URL for the home/landing photo shown in the tenant's branded UI. */
    company_home_photo: string | null;

    /** Optional CSS colour string used as the tenant's primary brand colour. */
    company_brand_colour: string | null;

    /** Optional URL for the tenant's logo asset. */
    company_brand_logo: string | null;

    /** Optional URL for the tenant's favicon asset. */
    company_brand_favicon: string | null;

    /** ISO-8601 timestamp of row creation. */
    created_at: string;

    /** ISO-8601 timestamp of the most recent update; refreshed by the repository on each `update`. */
    updated_at: string;
}

/**
 * Request payload accepted by `POST /companies`.
 *
 * @remarks
 * Only `company_name` is required; the branding fields can be filled in
 * later via {@link UpdateCompanyBody}. `company_enabled` is intentionally
 * omitted — new companies are created **disabled** by the database default
 * (`company_enabled BOOLEAN DEFAULT FALSE`) and must be explicitly
 * enabled via the update endpoint once configured.
 */
export interface CreateCompanyBody {
    /** Display name of the tenant. Must be unique. */
    company_name: string;

    /** Optional home/landing photo URL. */
    company_home_photo?: string;

    /** Optional primary brand colour. */
    company_brand_colour?: string;

    /** Optional brand logo URL. */
    company_brand_logo?: string;

    /** Optional brand favicon URL. */
    company_brand_favicon?: string;
}

/**
 * Request payload accepted by `PUT /companies/:id`.
 *
 * @remarks
 * Every field is optional — a partial update only writes the columns that
 * are present. Submitting an empty object is a no-op and returns the
 * existing row unchanged (see
 * {@link ../companies.service.js | CompaniesService.update}).
 */
export interface UpdateCompanyBody {
    /** New display name. Must remain unique across the `companies` table. */
    company_name?: string;

    /** Toggle the soft-disabled flag. */
    company_enabled?: boolean;

    /** Replace the home/landing photo URL. */
    company_home_photo?: string;

    /** Replace the primary brand colour. */
    company_brand_colour?: string;

    /** Replace the brand logo URL. */
    company_brand_logo?: string;

    /** Replace the brand favicon URL. */
    company_brand_favicon?: string;
}