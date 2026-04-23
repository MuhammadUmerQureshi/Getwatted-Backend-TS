export interface SiteGroupManager {
    sites_group_manager_id: number;
    site_group_id: number;
    manager_user_id: string;
    assigned_at: string;
    sites_group_manager_is_active: boolean;
    updated_at: string;
    sites_group_name: string;
    sites_group_company_id: number;
    company_name: string;
    manager_first_name: string | null;
    manager_last_name: string | null;
    manager_email: string | null;
}

export interface CreateSiteGroupManagerBody {
    site_group_id: number;
    manager_user_id: string;
    sites_group_manager_is_active?: boolean;
}

export interface UpdateSiteGroupManagerBody {
    sites_group_manager_is_active: boolean;
}