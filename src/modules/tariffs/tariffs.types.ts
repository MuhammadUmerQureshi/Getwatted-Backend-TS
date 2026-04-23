export type TariffType = 'time_based' | 'energy_based' | 'flat' | 'hybrid';
export type TariffPer = 'kwh' | 'minute' | 'hour' | 'session';

export interface Tariff {
    tariffs_id: number;
    tariffs_company_id: number;
    tariffs_enabled: boolean;
    tariffs_name: string;
    tariffs_type: TariffType | null;
    tariffs_per: TariffPer | null;
    tariffs_rate_daytime: string | null;
    tariffs_rate_nighttime: string | null;
    tariffs_daytime_from: string | null;
    tariffs_daytime_to: string | null;
    tariffs_nighttime_from: string | null;
    tariffs_nighttime_to: string | null;
    tariffs_fixed_start_fee: string | null;
    tariffs_idle_charging_fee: string | null;
    tariffs_idle_apply_after_sec: number | null;
    created_at: string;
    updated_at: string;
    company_name: string;
}

export interface CreateTariffBody {
    tariffs_name: string;
    tariffs_company_id?: number;
    tariffs_enabled?: boolean;
    tariffs_type?: TariffType;
    tariffs_per?: TariffPer;
    tariffs_rate_daytime?: number;
    tariffs_rate_nighttime?: number;
    tariffs_daytime_from?: string;
    tariffs_daytime_to?: string;
    tariffs_nighttime_from?: string;
    tariffs_nighttime_to?: string;
    tariffs_fixed_start_fee?: number;
    tariffs_idle_charging_fee?: number;
    tariffs_idle_apply_after_sec?: number;
}

export interface UpdateTariffBody {
    tariffs_name?: string;
    tariffs_company_id?: number;
    tariffs_enabled?: boolean;
    tariffs_type?: TariffType;
    tariffs_per?: TariffPer;
    tariffs_rate_daytime?: number;
    tariffs_rate_nighttime?: number;
    tariffs_daytime_from?: string;
    tariffs_daytime_to?: string;
    tariffs_nighttime_from?: string;
    tariffs_nighttime_to?: string;
    tariffs_fixed_start_fee?: number;
    tariffs_idle_charging_fee?: number;
    tariffs_idle_apply_after_sec?: number;
}