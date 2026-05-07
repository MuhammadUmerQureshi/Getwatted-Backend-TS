/**
 * Hand-written TypeScript types for the drivers-groups module.
 *
 * @remarks
 * A **driver group** is a tenant-scoped collection of drivers used to
 * apply a shared tariff or operational policy. Drivers reference the
 * group via their `driver_group_id`, and the group optionally pins a
 * default `drivers_group_tariff_id` that the billing pipeline reads
 * when computing session cost.
 *
 * These shapes describe the data exchanged at the service / repository
 * boundary and must stay in lock-step with the JSON Schemas in
 * {@link ./drivers-groups.schema.js | drivers-groups.schema.ts}; a
 * mismatch surfaces as a 500 from response validation rather than a
 * compile-time error.
 *
 * @packageDocumentation
 */

/**
 * Read shape returned by every read path on the drivers-groups module.
 *
 * @remarks
 * `tariffs_name` is joined from the `tariffs` table for client
 * convenience and is `null` when no tariff is pinned. `company_name`
 * is joined from `companies` and is always present (the underlying
 * column is `NOT NULL`).
 */
export interface DriverGroup {
    /** Surrogate primary key assigned by Postgres. */
    drivers_group_id: number;

    /** Owning tenant. */
    drivers_group_company_id: number;

    /** Display name of the group. Unique within a company. */
    drivers_group_name: string;

    /** When `false`, the group is treated as soft-disabled by downstream services. */
    drivers_group_enabled: boolean;

    /** Optional default tariff applied to drivers in the group. */
    drivers_group_tariff_id: number | null;

    /** ISO-8601 timestamp of row creation. */
    created_at: string;

    /** ISO-8601 timestamp of the most recent update. */
    updated_at: string;

    /** Joined from `companies.company_name`. */
    company_name: string;

    /** Joined from `tariffs.tariffs_name`; `null` when no tariff is pinned. */
    tariffs_name: string | null;
}

/**
 * Body of a `POST /drivers-groups` request, after the request envelope
 * has been unwrapped.
 *
 * @remarks
 * `drivers_group_company_id` is **super-admin-only**. For every other
 * role the service ignores any client-supplied value and stamps the
 * group with the caller's JWT `company_id` to prevent cross-tenant
 * creation.
 *
 * If `drivers_group_tariff_id` is supplied, the service additionally
 * checks that the tariff belongs to the same company as the group.
 */
export interface CreateDriverGroup {
    drivers_group_name: string;
    /** Super-admin-only. Ignored for every other role. */
    drivers_group_company_id?: number;
    drivers_group_enabled?: boolean;
    drivers_group_tariff_id?: number;
}

/**
 * Body of a `PUT /drivers-groups/:id` request, after the request
 * envelope has been unwrapped.
 *
 * @remarks
 * `drivers_group_tariff_id` is nullable to allow explicit unpinning;
 * the repository uses `'drivers_group_tariff_id' in fields` rather
 * than `!== undefined` so a `null` is treated as "set to null" rather
 * than "skip the column".
 *
 * Like {@link CreateDriverGroup}, `drivers_group_company_id` is
 * super-admin-only — the service strips the field for every other
 * role before the SQL UPDATE.
 */
export interface UpdateDriverGroup {
    drivers_group_name?: string;
    /** Super-admin-only. Stripped from non-super-admin requests. */
    drivers_group_company_id?: number;
    drivers_group_enabled?: boolean;
    /** Set to a number to pin / re-pin; set to `null` to unpin. */
    drivers_group_tariff_id?: number | null;
}
