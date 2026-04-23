export interface BillingProfile {
    billing_profile_id: number;
    billing_profile_user_id: string;
    billing_profile_stripe_cus_id: string;
    billing_profile_deleted_at: string | null;
    created_at: string;
    updated_at: string;
    // joined from users
    user_email: string | null;
    user_first_name: string | null;
    user_last_name: string | null;
    user_company_id: number | null;
}
