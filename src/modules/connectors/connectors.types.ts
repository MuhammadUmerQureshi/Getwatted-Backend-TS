/**
 * Hand-written TypeScript types for the connectors module.
 *
 * @remarks
 * A **connector** is a single physical socket on a {@link Charger}.
 * Connectors carry a 4-part composite primary key
 * `(connector_id, connector_company_id, connector_site_id, connector_charger_id)`
 * because the OCPP-level `connector_id` is only unique within a
 * specific charger. Routes therefore use the
 * `:site_id/:charger_id/:connector_id` triple, with the company id
 * resolved from the caller's JWT (or, for super-admins, looked up
 * directly).
 *
 * Live state field `connector_status` is updated by the OCPP-J
 * gateway from `StatusNotification` messages. The other fields are
 * static configuration owned by this module.
 *
 * These shapes describe the data exchanged at the service /
 * repository boundary and must stay in lock-step with the JSON
 * Schemas in
 * {@link ./connectors.schema.js | connectors.schema.ts}; a mismatch
 * surfaces as a 500 from response validation rather than a
 * compile-time error.
 *
 * @packageDocumentation
 */

/**
 * Read shape returned by every read path on the connectors module.
 *
 * @remarks
 * `company_name`, `site_name`, and `charger_name` are joined from
 * `companies`, `sites`, and `chargers` for client display.
 */
export interface Connector {
    /** OCPP-level connector identifier; unique within a charger. */
    connector_id: number;

    /** Owning tenant. Part of the composite primary key. */
    connector_company_id: number;

    /** Owning site. Part of the composite primary key. */
    connector_site_id: number;

    /** Owning charger. Part of the composite primary key. */
    connector_charger_id: number;

    connector_type: string | null;
    connector_enabled: boolean;

    /** Live state. Written by the OCPP-J gateway from `StatusNotification`. */
    connector_status: string | null;

    connector_max_volt: number | null;
    connector_max_amp: number | null;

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
}

/**
 * Body of a `POST /connectors` request, after the request envelope
 * has been unwrapped.
 *
 * @remarks
 * `connector_company_id` is **super-admin-only**. For every other
 * role the service ignores any client-supplied value and stamps the
 * row with the caller's JWT `company_id` to prevent cross-tenant
 * creation.
 *
 * The composite-key uniqueness invariant on
 * `(connector_id, connector_company_id, connector_site_id, connector_charger_id)`
 * is enforced by the database.
 */
export interface CreateConnector {
    connector_id: number;
    connector_charger_id: number;
    connector_site_id: number;
    /** Super-admin-only. Ignored for every other role. */
    connector_company_id?: number;
    connector_type?: string;
    connector_enabled?: boolean;
    connector_status?: string;
    connector_max_volt?: number;
    connector_max_amp?: number;
}

/**
 * Body of a `PUT /connectors/:site_id/:charger_id/:connector_id`
 * request, after the request envelope has been unwrapped.
 *
 * @remarks
 * Composite-key fields are not mutable through this body. The service
 * accepts `connector_status` updates so operator UIs can correct
 * stale gateway state, but the OCPP-J gateway is the canonical writer.
 */
export interface UpdateConnector {
    connector_type?: string;
    connector_enabled?: boolean;
    connector_status?: string;
    connector_max_volt?: number;
    connector_max_amp?: number;
}
