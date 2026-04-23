export type PaymentStatus =
    | 'requires_payment_method'
    | 'requires_confirmation'
    | 'requires_action'
    | 'processing'
    | 'requires_capture'
    | 'canceled'
    | 'succeeded'
    | 'failed';

export interface Payment {
    payment_id: number;
    payment_driver_id: number | null;
    payment_company_id: number;
    payment_site_id: number;
    payment_charger_id: number;
    payment_session_id: number | null;
    payment_profile_id: number;
    payment_method_id: number | null;
    payment_amount_minor: string;   // BIGINT comes back as string from pg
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
    // joined
    company_name: string;
    site_name: string;
    driver_user_id: string | null;
}

export interface CreatePaymentBody {
    payment_driver_id: number;
    payment_company_id?: number;
    payment_site_id: number;
    payment_charger_id: number;
    payment_session_id?: number;
    /** payment_method_id (local DB id) to charge */
    payment_method_id: number;
    /** Amount in major currency units (e.g. 10.99 for USD $10.99) — converted to minor units internally */
    payment_amount: number;
    payment_currency?: string;
}

export interface UpdatePaymentBody {
    payment_status?: PaymentStatus;
    payment_stripe_intent_id?: string;
    payment_stripe_charge_id?: string;
    payment_failure_code?: string;
    payment_failure_message?: string;
    payment_next_action_type?: string;
    payment_receipt_url?: string;
    payment_charged_at?: string;
}
