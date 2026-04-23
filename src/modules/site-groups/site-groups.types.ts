export interface SiteGroup {
    sites_group_id: number;
    sites_group_company_id: number;
    sites_group_name: string;
    sites_group_enabled: boolean;
    created_at: string;
    updated_at: string;
    company_name: string;        // joined from companies
}

export interface CreateSiteGroupBody {
    sites_group_name: string;
    sites_group_enabled?: boolean;
    sites_group_company_id?: number;   // super_admin only; others get caller's company_id auto-set
}

export interface UpdateSiteGroupBody {
    sites_group_name?: string;
    sites_group_enabled?: boolean;
    sites_group_company_id?: number;   // super_admin only
}