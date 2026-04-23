export interface Connector {
    connector_id: number;
    connector_company_id: number;
    connector_site_id: number;
    connector_charger_id: number;
    connector_type: string | null;
    connector_enabled: boolean;
    connector_status: string | null;
    connector_max_volt: number | null;
    connector_max_amp: number | null;
    created_at: string;
    updated_at: string;
    company_name: string;
    site_name: string;
    charger_name: string;
}

export interface CreateConnectorBody {
    connector_id: number;
    connector_charger_id: number;
    connector_site_id: number;
    connector_company_id?: number;
    connector_type?: string;
    connector_enabled?: boolean;
    connector_status?: string;
    connector_max_volt?: number;
    connector_max_amp?: number;
}

export interface UpdateConnectorBody {
    connector_type?: string;
    connector_enabled?: boolean;
    connector_status?: string;
    connector_max_volt?: number;
    connector_max_amp?: number;
}