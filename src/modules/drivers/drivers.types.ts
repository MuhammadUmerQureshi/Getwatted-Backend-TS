/**
 * Hand-written TypeScript types for the drivers module.
 *
 * @remarks
 * A **driver** is the per-user EV-charging profile that hangs off the
 * `users` table. Driver rows are not created by this module — they are
 * created by the users-module Keycloak saga when a user is provisioned
 * with the `driver` role — but the read / update / delete paths live
 * here so a `driver`-role user (or their tenant administrator) can
 * manage notification preferences and group assignment without going
 * through the broader users API.
 *
 * These shapes describe the data exchanged at the service / repository
 * boundary and must stay in lock-step with the JSON Schemas in
 * {@link ./drivers.schema.js | drivers.schema.ts}; a mismatch surfaces
 * as a 500 from response validation rather than a compile-time error.
 *
 * @packageDocumentation
 */

/**
 * Read shape returned by every read path on the drivers module.
 *
 * @remarks
 * Tenant scoping uses the joined `user_company_id`, not a column on
 * `drivers` directly — drivers inherit their tenant from the owning
 * user. The remaining `user_*` and `company_name` columns are joined
 * from `users` / `companies` for client convenience.
 *
 * `driver_group_id` is nullable because a driver may be unassigned;
 * the `LEFT JOIN drivers_group` consequently produces a `null`
 * `drivers_group_name` for those rows.
 */
export interface Driver {
    /** Surrogate primary key assigned by Postgres. */
    driver_id: number;

    /** Owning user's Keycloak `sub`. Unique on the `drivers` table. */
    driver_user_id: string;

    /** Optional drivers-group assignment. */
    driver_group_id: number | null;

    /** Per-driver notification toggles. */
    driver_notif_actions: boolean;
    driver_notif_payments: boolean;
    driver_notif_system: boolean;

    /** ISO-8601 timestamp of row creation. */
    created_at: string;

    /** ISO-8601 timestamp of the most recent update. */
    updated_at: string;

    /** Joined from `users.user_first_name`. */
    user_first_name: string | null;

    /** Joined from `users.user_last_name`. */
    user_last_name: string | null;

    /** Joined from `users.user_email`. */
    user_email: string | null;

    /** Joined from `users.user_phone`. */
    user_phone: string | null;

    /**
     * Joined from `users.user_company_id`; load-bearing for tenant
     * scoping in {@link DriversService.enforceScope}.
     */
    user_company_id: number | null;

    /** Joined from `companies.company_name`. */
    company_name: string | null;

    /** Joined from `drivers_group.drivers_group_name`; `null` when unassigned. */
    drivers_group_name: string | null;
}

/**
 * Body of a `PUT /drivers/:id` request, after the request envelope has
 * been unwrapped.
 *
 * @remarks
 * `driver_group_id` is nullable to allow explicit unassignment; the
 * repository uses `'driver_group_id' in fields` rather than
 * `!== undefined` so a `null` is treated as "set to null" rather than
 * "skip the column".
 */
export interface UpdateDriver {
    /** Set to a number to assign / re-assign; set to `null` to unassign. */
    driver_group_id?: number | null;
    driver_notif_actions?: boolean;
    driver_notif_payments?: boolean;
    driver_notif_system?: boolean;
}
