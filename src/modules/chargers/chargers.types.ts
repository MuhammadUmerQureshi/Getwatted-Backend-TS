/**
 * Hand-written TypeScript types for the chargers module.
 *
 * @remarks
 * A **charger** is a physical EV charging station hosted at a site.
 * Chargers have a composite primary key
 * `(charger_id, charger_company_id, charger_site_id)` rather than a
 * surrogate id because `charger_id` is the OCPP-level identifier
 * assigned by the operator and is only unique within a site. Routes
 * therefore use the `:/site_id/:charger_id` pair, with the company id
 * resolved from the caller's JWT (or, for super-admins, from the
 * existing row).
 *
 * Live state fields (`charger_is_online`, `charger_last_conn`,
 * `charger_last_disconn`, `charger_last_heartbeat`,
 * `charger_firmware_version`) are written by the OCPP-J gateway, not
 * by this module's routes — the gateway is a separate process that
 * updates these columns directly.
 *
 * These shapes describe the data exchanged at the service / repository
 * boundary and must stay in lock-step with the JSON Schemas in
 * {@link ./chargers.schema.js | chargers.schema.ts}; a mismatch
 * surfaces as a 500 from response validation rather than a
 * compile-time error.
 *
 * @packageDocumentation
 */

/**
 * Read shape returned by every read path on the chargers module.
 *
 * @remarks
 * The day-of-week schedule fields (`charger_<day>_from` / `_to`) are
 * stored as `TIME` in Postgres and serialised as strings by
 * `node-postgres`; they are nullable because a charger that runs
 * `charger_active_24x7 = true` does not need a schedule.
 *
 * `company_name` and `site_name` are joined from `companies` and
 * `sites` for client display.
 */
export interface Charger {
    /** OCPP-level charger identifier; unique within a site. */
    charger_id: number;

    /** Owning tenant. Part of the composite primary key. */
    charger_company_id: number;

    /** Owning site. Part of the composite primary key. */
    charger_site_id: number;

    /** Display name. Unique within a site. */
    charger_name: string;

    charger_latitude: number | null;
    charger_longitude: number | null;
    charger_brand: string | null;
    charger_model: string | null;
    charger_type: string | null;
    charger_serial: string | null;
    charger_meter: string | null;
    charger_meter_serial: string | null;
    charger_pincode: string | null;
    charger_ws_url: string | null;
    charger_iccid: string | null;

    charger_availability: boolean;
    /** Live state. Written by the OCPP-J gateway, not by this module. */
    charger_is_online: boolean;
    charger_enabled: boolean;
    charger_access_type: string | null;

    /** When `true`, the day-of-week schedule fields are ignored. */
    charger_active_24x7: boolean;

    charger_mon_from: string | null;
    charger_mon_to: string | null;
    charger_tue_from: string | null;
    charger_tue_to: string | null;
    charger_wed_from: string | null;
    charger_wed_to: string | null;
    charger_thu_from: string | null;
    charger_thu_to: string | null;
    charger_fri_from: string | null;
    charger_fri_to: string | null;
    charger_sat_from: string | null;
    charger_sat_to: string | null;
    charger_sun_from: string | null;
    charger_sun_to: string | null;

    /** Live state. Written by the OCPP-J gateway. */
    charger_last_conn: string | null;
    /** Live state. Written by the OCPP-J gateway. */
    charger_last_disconn: string | null;
    /** Live state. Written by the OCPP-J gateway. */
    charger_last_heartbeat: string | null;

    charger_photo: string | null;
    /** Live state. Written by the OCPP-J gateway on `BootNotification`. */
    charger_firmware_version: string | null;

    /** ISO-8601 timestamp of row creation. */
    created_at: string;

    /** ISO-8601 timestamp of the most recent update. */
    updated_at: string;

    /** Joined from `companies.company_name`. */
    company_name: string;

    /** Joined from `sites.site_name`. */
    site_name: string;
}

/**
 * Body of a `POST /chargers` request, after the request envelope has
 * been unwrapped.
 *
 * @remarks
 * `charger_company_id` is **super-admin-only**. For every other role
 * the service ignores any client-supplied value and stamps the row
 * with the caller's JWT `company_id` to prevent cross-tenant
 * creation.
 *
 * The OCPP-side identifier `charger_id` is supplied by the caller
 * because it is the operator's chosen identifier, not a surrogate
 * key. The composite uniqueness invariant on
 * `(charger_id, charger_company_id, charger_site_id)` is enforced
 * by the database.
 */
export interface CreateCharger {
    charger_id: number;
    charger_site_id: number;
    /** Super-admin-only. Ignored for every other role. */
    charger_company_id?: number;
    charger_name: string;
    charger_latitude?: number;
    charger_longitude?: number;
    charger_brand?: string;
    charger_model?: string;
    charger_type?: string;
    charger_serial?: string;
    charger_meter?: string;
    charger_meter_serial?: string;
    charger_pincode?: string;
    charger_ws_url?: string;
    charger_iccid?: string;
    charger_availability?: boolean;
    charger_enabled?: boolean;
    charger_access_type?: string;
    charger_active_24x7?: boolean;
    charger_mon_from?: string;
    charger_mon_to?: string;
    charger_tue_from?: string;
    charger_tue_to?: string;
    charger_wed_from?: string;
    charger_wed_to?: string;
    charger_thu_from?: string;
    charger_thu_to?: string;
    charger_fri_from?: string;
    charger_fri_to?: string;
    charger_sat_from?: string;
    charger_sat_to?: string;
    charger_sun_from?: string;
    charger_sun_to?: string;
    charger_photo?: string;
    charger_firmware_version?: string;
}

/**
 * Body of a `PUT /chargers/:site_id/:charger_id` request, after the
 * request envelope has been unwrapped.
 *
 * @remarks
 * The composite key fields (`charger_id`, `charger_site_id`) are not
 * mutable through this body — the URL is authoritative. Only
 * `charger_company_id` can move a charger to a different tenant, and
 * even that is super-admin-only (the service strips it for every
 * other role before the SQL UPDATE).
 *
 * Live-state fields (`charger_is_online`, `charger_last_conn`,
 * `charger_last_disconn`, `charger_last_heartbeat`) are intentionally
 * not part of this body; they are written exclusively by the OCPP-J
 * gateway.
 */
export interface UpdateCharger {
    charger_name?: string;
    /** Super-admin-only. Stripped from non-super-admin requests. */
    charger_company_id?: number;
    charger_latitude?: number;
    charger_longitude?: number;
    charger_brand?: string;
    charger_model?: string;
    charger_type?: string;
    charger_serial?: string;
    charger_meter?: string;
    charger_meter_serial?: string;
    charger_pincode?: string;
    charger_ws_url?: string;
    charger_iccid?: string;
    charger_availability?: boolean;
    charger_enabled?: boolean;
    charger_access_type?: string;
    charger_active_24x7?: boolean;
    charger_mon_from?: string;
    charger_mon_to?: string;
    charger_tue_from?: string;
    charger_tue_to?: string;
    charger_wed_from?: string;
    charger_wed_to?: string;
    charger_thu_from?: string;
    charger_thu_to?: string;
    charger_fri_from?: string;
    charger_fri_to?: string;
    charger_sat_from?: string;
    charger_sat_to?: string;
    charger_sun_from?: string;
    charger_sun_to?: string;
    charger_photo?: string;
    charger_firmware_version?: string;
}
