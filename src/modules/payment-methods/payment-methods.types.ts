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
    // joined from billing_profiles → users
    billing_profile_user_id: string;
    user_company_id: number | null;
}

export interface CreatePaymentMethodBody {
    /** Required only for super_admin to specify whose profile to attach to */
    payment_method_profile_id?: number;
    payment_method_stripe_pm_id: string;
    payment_method_is_default?: boolean;
}

export interface UpdatePaymentMethodBody {
    payment_method_is_default?: boolean;
}
