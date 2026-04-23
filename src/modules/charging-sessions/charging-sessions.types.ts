export interface ChargingSession {
    charging_session_id: number;
    charging_session_company_id: number;
    charging_session_site_id: number;
    charging_session_charger_id: number;
    charging_session_connector_id: number;
    charging_session_driver_id: number | null;
    charging_session_rfid_card: string | null;
    charging_session_start_time: string | null;
    charging_session_end_time: string | null;
    charging_session_duration: string | null;
    charging_session_stop_reason: string | null;
    charging_session_status: string | null;
    charging_session_energy_kwh: number | null;
    charging_session_tariff_id: number | null;
    charging_session_cost: number | null;
    charging_session_discount_id: number | null;
    charging_session_payment_amount: number | null;
    charging_session_payment_status: string | null;
    created_at: string;
    updated_at: string;
    company_name: string;
    site_name: string;
    charger_name: string;
    connector_type: string | null;
    driver_user_id: string | null;
    tariffs_name: string | null;
}

export interface CreateChargingSessionBody {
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

export interface UpdateChargingSessionBody {
    charging_session_driver_id?: number | null;
    charging_session_rfid_card?: string;
    charging_session_start_time?: string;
    charging_session_end_time?: string;
    charging_session_duration?: string;
    charging_session_stop_reason?: string;
    charging_session_status?: string;
    charging_session_energy_kwh?: number;
    charging_session_tariff_id?: number | null;
    charging_session_cost?: number;
    charging_session_discount_id?: number | null;
    charging_session_payment_amount?: number;
    charging_session_payment_status?: string;
}