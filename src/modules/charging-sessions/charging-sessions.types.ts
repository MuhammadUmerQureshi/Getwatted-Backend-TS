/**
 * Hand-written TypeScript types for the charging-sessions module.
 *
 * @remarks
 * A **charging session** is a single end-to-end charging transaction:
 * a driver authenticated at a connector, energy was delivered, and the
 * transaction was settled. Sessions today are REST-driven; in a
 * future iteration the OCPP-J gateway will create rows from
 * `StartTransaction` and close them on `StopTransaction`. The shape
 * here is forward-compatible with that model.
 *
 * Sessions are tenant-scoped via `charging_session_company_id` and
 * additionally honour a per-driver visibility wrinkle on the read
 * paths: callers with `user_role === 'driver'` see only sessions
 * where `charging_session_driver_id` resolves to their own driver
 * profile (looked up by `manager_user_id` → `driver_id`).
 *
 * These shapes describe the data exchanged at the service /
 * repository boundary and must stay in lock-step with the JSON
 * Schemas in
 * {@link ./charging-sessions.schema.js | charging-sessions.schema.ts};
 * a mismatch surfaces as a 500 from response validation rather than
 * a compile-time error.
 *
 * @packageDocumentation
 */

/**
 * Read shape returned by every read path on the charging-sessions module.
 *
 * @remarks
 * All lifecycle and billing fields are nullable because a session can
 * be in any of several states (created, in-progress, completed,
 * settled, failed). Display fields are joined from the upstream
 * tables (`companies`, `sites`, `chargers`, `connectors`, `drivers`,
 * `tariffs`).
 */
export interface ChargingSession {
    /** Surrogate primary key assigned by Postgres. */
    charging_session_id: number;

    /** Owning tenant. */
    charging_session_company_id: number;
    charging_session_site_id: number;
    charging_session_charger_id: number;
    charging_session_connector_id: number;

    /** Resolved driver row; `null` for RFID-only or admin-initiated sessions. */
    charging_session_driver_id: number | null;
    charging_session_rfid_card: string | null;

    /** Lifecycle: ISO-8601 timestamps. */
    charging_session_start_time: string | null;
    charging_session_end_time: string | null;
    /** Postgres `INTERVAL`, serialised as a string. */
    charging_session_duration: string | null;
    charging_session_stop_reason: string | null;
    charging_session_status: string | null;

    /** Billing inputs. */
    charging_session_energy_kwh: number | null;
    charging_session_tariff_id: number | null;

    /** Billing outputs. Computed by the billing pipeline. */
    charging_session_cost: number | null;
    charging_session_discount_id: number | null;
    charging_session_payment_amount: number | null;
    charging_session_payment_status: string | null;

    /** ISO-8601 timestamp of row creation. */
    created_at: string;

    /** ISO-8601 timestamp of the most recent update. */
    updated_at: string;

    /** Joined from `companies.company_name`. */
    company_name: string;
    /** Joined from `sites.site_name`. */
    site_name: string;
    /** Joined from `chargers.charger_name`. */
    charger_name: string;
    /** Joined from `connectors.connector_type`. */
    connector_type: string | null;
    /** Joined from `drivers.driver_user_id`; `null` when no driver is attached. */
    driver_user_id: string | null;
    /** Joined from `tariffs.tariffs_name`. */
    tariffs_name: string | null;
}

/**
 * Body of a `POST /charging-sessions` request, after the request
 * envelope has been unwrapped.
 *
 * @remarks
 * `charging_session_company_id` is **super-admin-only**. For every
 * other role the service ignores any client-supplied value and
 * stamps the row with the caller's JWT `company_id` to prevent
 * cross-tenant creation.
 */
export interface CreateChargingSession {
    /** Super-admin-only. Ignored for every other role. */
    charging_session_company_id?: number;
    charging_session_site_id: number;
    charging_session_charger_id: number;
    charging_session_connector_id: number;
    charging_session_driver_id?: number;
    charging_session_rfid_card?: string;
    charging_session_start_time?: string;
    charging_session_end_time?: string;
    charging_session_duration?: string;
    charging_session_stop_reason?: string;
    charging_session_status?: string;
    charging_session_energy_kwh?: number;
    charging_session_tariff_id?: number;
    charging_session_cost?: number;
    charging_session_discount_id?: number;
    charging_session_payment_amount?: number;
    charging_session_payment_status?: string;
}

/**
 * Body of a `PUT /charging-sessions/:id` request, after the request
 * envelope has been unwrapped.
 *
 * @remarks
 * Billing-output fields (`charging_session_tariff_id`, `_cost`,
 * `_discount_id`, `_payment_amount`, `_payment_status`) are
 * super-admin-only — the service strips them for every other role
 * before the SQL UPDATE so a tenant admin cannot edit charges
 * after the fact. Drivers may update operational fields on their
 * own sessions but not billing fields.
 *
 * `charging_session_driver_id`, `charging_session_tariff_id`, and
 * `charging_session_discount_id` are nullable to allow explicit
 * unsetting via the `'<field>' in fields` repository pattern.
 */
export interface UpdateChargingSession {
    charging_session_driver_id?: number | null;
    charging_session_rfid_card?: string;
    charging_session_start_time?: string;
    charging_session_end_time?: string;
    charging_session_duration?: string;
    charging_session_stop_reason?: string;
    charging_session_status?: string;
    charging_session_energy_kwh?: number;
    /** Super-admin-only. Stripped from non-super-admin requests. */
    charging_session_tariff_id?: number | null;
    /** Super-admin-only. Stripped from non-super-admin requests. */
    charging_session_cost?: number;
    /** Super-admin-only. Stripped from non-super-admin requests. */
    charging_session_discount_id?: number | null;
    /** Super-admin-only. Stripped from non-super-admin requests. */
    charging_session_payment_amount?: number;
    /** Super-admin-only. Stripped from non-super-admin requests. */
    charging_session_payment_status?: string;
}
