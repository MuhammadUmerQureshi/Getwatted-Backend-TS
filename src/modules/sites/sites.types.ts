export interface Site {
    site_id: number;
    site_company_id: number;
    site_enabled: boolean;
    site_name: string;
    site_group_id: number;
    site_address: string | null;
    site_city: string | null;
    site_region: string | null;
    site_country: string | null;
    site_zip_code: string | null;
    site_latitude: string | null;
    site_longitude: string | null;
    site_tax_rate: string | null;
    site_contact_name: string | null;
    site_contact_phone: string | null;
    site_contact_email: string | null;
    created_at: string;
    updated_at: string;
    company_name: string;
    sites_group_name: string;
}

export interface CreateSiteBody {
    site_name: string;
    site_group_id: number;
    site_company_id?: number;
    site_enabled?: boolean;
    site_address?: string;
    site_city?: string;
    site_region?: string;
    site_country?: string;
    site_zip_code?: string;
    site_latitude?: number;
    site_longitude?: number;
    site_tax_rate?: number;
    site_contact_name?: string;
    site_contact_phone?: string;
    site_contact_email?: string;
}

export interface UpdateSiteBody {
    site_name?: string;
    site_group_id?: number;
    site_company_id?: number;
    site_enabled?: boolean;
    site_address?: string;
    site_city?: string;
    site_region?: string;
    site_country?: string;
    site_zip_code?: string;
    site_latitude?: number;
    site_longitude?: number;
    site_tax_rate?: number;
    site_contact_name?: string;
    site_contact_phone?: string;
    site_contact_email?: string;
}