/**
 * Hand-written TypeScript types for the billing-profiles module.
 *
 * @remarks
 * These interfaces describe the shapes used at the service / repository
 * boundary. They must stay in lock-step with the JSON Schemas in
 * {@link ./billing-profiles.schema.js | billing-profiles.schema.ts}; a
 * mismatch surfaces as a 500 from response validation rather than a
 * compile-time error.
 *
 * Note: this module does not declare `Create` / `Update` payload types
 * because billing profiles are auto-created by
 * {@link ./billing-profiles.service.js | getOrCreateBillingProfile}
 * (called from the payment-methods setup-intent flow), not by a
 * client-driven create endpoint. The only mutating client route is
 * `DELETE`, which has no body.
 *
 * @packageDocumentation
 */

/**
 * Read shape returned by every read path on the billing-profiles
 * module.
 *
 * @remarks
 * The `user_*` fields are joined from the `users` table, not stored
 * on `billing_profiles`. They are nullable when the underlying user
 * row has been removed; `user_company_id` in particular feeds the
 * service's tenant-scope check, so a `null` value effectively makes
 * the profile invisible to non-super-admin callers.
 */
export interface BillingProfile {
    billing_profile_id: number;
    billing_profile_user_id: string;
    billing_profile_stripe_cus_id: string;
    billing_profile_deleted_at: string | null;
    created_at: string;
    updated_at: string;
    /** Joined from `users.user_email`. */
    user_email: string | null;
    /** Joined from `users.user_first_name`. */
    user_first_name: string | null;
    /** Joined from `users.user_last_name`. */
    user_last_name: string | null;
    /** Joined from `users.user_company_id`; consumed by `enforceScope`. */
    user_company_id: number | null;
}
