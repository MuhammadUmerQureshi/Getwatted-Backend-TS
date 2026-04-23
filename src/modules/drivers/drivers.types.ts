export interface Driver {
    driver_id: number;
    driver_user_id: string;
    driver_group_id: number | null;
    driver_notif_actions: boolean;
    driver_notif_payments: boolean;
    driver_notif_system: boolean;
    created_at: string;
    updated_at: string;
    // joined from users
    user_first_name: string | null;
    user_last_name: string | null;
    user_email: string | null;
    user_phone: string | null;
    user_company_id: number | null;
    company_name: string | null;
    // joined from drivers_group
    drivers_group_name: string | null;
}

export interface UpdateDriverBody {
    driver_group_id?: number | null;
    driver_notif_actions?: boolean;
    driver_notif_payments?: boolean;
    driver_notif_system?: boolean;
}