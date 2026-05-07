/**
 * Type definitions for the payments module.
 *
 * @remarks
 * A **payment** is a charge attempt against a saved Stripe PaymentMethod.
 * Each row carries the lifecycle status, idempotency key, and Stripe
 * intent / charge ids so the platform can audit a session's billing
 * outcome end-to-end.
 *
 * Field shapes here must stay in lock-step with the JSON Schemas in
 * {@link ../payments.schema.js | payments.schema.ts}; drift between the
 * two causes silent 500s when the service returns data that fails
 * response validation.
 *
 * @packageDocumentation
 */

/**
 * Lifecycle status mirroring Stripe's `PaymentIntent.status` enum.
 *
 * @remarks
 * The set of values is a superset of the states the platform
 * actually emits — some only arise on async / 3DS flows. The schema
 * accepts every value so a webhook delivering an unexpected status
 * still validates.
 */
export type PaymentStatus =
    | 'requires_payment_method'
    | 'requires_confirmation'
    | 'requires_action'
    | 'processing'
    | 'requires_capture'
    | 'canceled'
    | 'succeeded'
    | 'failed';

/**
 * Full payment row as returned by the repository.
 *
 * @remarks
 * `payment_amount_minor` is a Postgres `BIGINT` and arrives as a
 * **string** from `node-postgres` to avoid silently truncating values
 * that exceed `Number.MAX_SAFE_INTEGER`. The repository performs joins
 * against `companies`, `sites`, and `drivers` so the row carries
 * `company_name`, `site_name`, and `driver_user_id` for tenant scoping
 * and display.
 */
export interface Payment {
    payment_id: number;
    payment_driver_id: number | null;
    payment_company_id: number;
    payment_site_id: number;
    payment_charger_id: number;
    payment_session_id: number | null;
    payment_profile_id: number;
    payment_method_id: number | null;
    /** BIGINT — returned as string by `node-postgres`. */
    payment_amount_minor: string;
    payment_currency: string;
    payment_status: PaymentStatus;
    payment_stripe_intent_id: string | null;
    payment_stripe_charge_id: string | null;
    payment_idempotency_key: string;
    payment_failure_code: string | null;
    payment_failure_message: string | null;
    payment_next_action_type: string | null;
    payment_receipt_url: string | null;
    payment_charged_at: string | null;
    created_at: string;
    updated_at: string;

    /** Joined display fields. */
    company_name: string;
    site_name: string;
    driver_user_id: string | null;
}

/**
 * Request payload accepted by `POST /payments`.
 *
 * @remarks
 * `payment_amount` is supplied in **major** currency units (e.g. `10.99`
 * for USD $10.99) and converted to minor units (cents) inside the
 * service before being sent to Stripe. This matches how the rest of the
 * codebase represents money in inputs.
 *
 * `payment_company_id` is required only for `super_admin` callers, who
 * can charge on behalf of any tenant. For everyone else it is taken
 * from the JWT.
 */
export interface CreatePayment {
    payment_driver_id: number;
    /** Required only for super_admin to specify whose tenant to charge. */
    payment_company_id?: number;
    payment_site_id: number;
    payment_charger_id: number;
    payment_session_id?: number;
    /** Local DB id of the saved {@link PaymentMethod} to charge. */
    payment_method_id: number;
    /** Major currency units (e.g. `10.99`). Converted to minor units internally. */
    payment_amount: number;
    payment_currency?: string;
}

/**
 * Request payload accepted by `PUT /payments/:id`.
 *
 * @remarks
 * Most fields are also written by the Stripe webhook handler — manual
 * updates through this endpoint are mainly for support-driven
 * corrections. Stripe-id fields and the `payment_charged_at` timestamp
 * should usually only be touched by the webhook flow.
 */
export interface UpdatePayment {
    payment_status?: PaymentStatus;
    payment_stripe_intent_id?: string;
    payment_stripe_charge_id?: string;
    payment_failure_code?: string;
    payment_failure_message?: string;
    payment_next_action_type?: string;
    payment_receipt_url?: string;
    payment_charged_at?: string;
}
