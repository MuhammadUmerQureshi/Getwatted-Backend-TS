export interface DriverGroup {
    drivers_group_id: number;
    drivers_group_company_id: number;
    drivers_group_name: string;
    drivers_group_enabled: boolean;
    drivers_group_tariff_id: number | null;
    created_at: string;
    updated_at: string;
    company_name: string;
    tariffs_name: string | null;
}

export interface CreateDriverGroupBody {
    drivers_group_name: string;
    drivers_group_company_id?: number;
    drivers_group_enabled?: boolean;
    drivers_group_tariff_id?: number;
}

export interface UpdateDriverGroupBody {
    drivers_group_name?: string;
    drivers_group_company_id?: number;
    drivers_group_enabled?: boolean;
    drivers_group_tariff_id?: number | null;
}