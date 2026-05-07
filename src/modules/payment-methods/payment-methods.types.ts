/**
 * Type definitions for the payment-methods module.
 *
 * @remarks
 * A **payment method** is a saved Stripe PaymentMethod object (typically
 * a card) attached to a Stripe Customer. The Customer is fronted by the
 * billing-profiles module: each row here points at a `billing_profile_id`,
 * which in turn carries the Stripe customer id and the owning Postgres
 * user.
 *
 * Field shapes here must stay in lock-step with the JSON Schemas in
 * {@link ../payment-methods.schema.js | payment-methods.schema.ts};
 * drift between the two causes silent 500s when the service returns
 * data that fails response validation.
 *
 * @packageDocumentation
 */

/**
 * Full payment-method row as returned by the repository.
 *
 * @remarks
 * The repository joins through `billing_profiles` and `users` so the
 * shape includes `billing_profile_user_id` and `user_company_id`
 * alongside the raw `payment_method_profile_id`. These joined fields
 * power the multi-branch tenant scoping (super_admin / driver-self /
 * tenant) without a follow-up query.
 *
 * Card-shape columns (`brand`, `last4`, `exp_month`, `exp_year`,
 * `fingerprint`) are nullable because Stripe payment methods include
 * non-card types (e.g. SEPA, ACH). When `payment_method_type !== 'card'`
 * the columns are `NULL`.
 *
 * `payment_method_deleted_at` carries soft-delete state: a non-null
 * value hides the row from every read path. The detach from Stripe
 * happens after the soft-delete commits, and is best-effort — see
 * {@link PaymentMethodsService.delete}.
 */
export interface PaymentMethod {
    payment_method_id: number;
    payment_method_profile_id: number;
    payment_method_stripe_pm_id: string;
    payment_method_type: string;
    payment_method_brand: string | null;
    payment_method_last4: string | null;
    payment_method_exp_month: number | null;
    payment_method_exp_year: number | null;
    payment_method_fingerprint: string | null;
    payment_method_is_default: boolean;
    payment_method_deleted_at: string | null;
    created_at: string;
    updated_at: string;

    /** Joined from `billing_profiles`. */
    billing_profile_user_id: string;

    /** Joined from `users` via `billing_profiles`. `null` for super_admin. */
    user_company_id: number | null;
}

/**
 * Request payload accepted by `POST /payment-methods`.
 *
 * @remarks
 * `payment_method_profile_id` is required only when the caller is
 * `super_admin` (so they can attach a payment method to any tenant's
 * billing profile). For drivers and tenant admins the service resolves
 * the profile from `caller.sub` via `getOrCreateBillingProfile`,
 * minting a Stripe Customer on first use.
 */
export interface CreatePaymentMethod {
    /** Required only for super_admin to specify whose profile to attach to. */
    payment_method_profile_id?: number;

    /** Stripe PaymentMethod id (`pm_…`) returned by Stripe Elements / SetupIntent. */
    payment_method_stripe_pm_id: string;

    /** Mark this PM as the customer's default for off-session charges. */
    payment_method_is_default?: boolean;
}

/**
 * Request payload accepted by `PUT /payment-methods/:id`.
 *
 * @remarks
 * Only `payment_method_is_default` is editable — every other column is
 * Stripe-derived metadata, written once during create and refreshed via
 * the `payment_method.updated` webhook in {@link ../webhooks}.
 */
export interface UpdatePaymentMethod {
    payment_method_is_default?: boolean;
}
