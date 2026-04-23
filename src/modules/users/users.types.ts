export interface User {
    user_id: string;
    user_role_id: number;
    user_first_name: string | null;
    user_last_name: string | null;
    user_email: string | null;
    user_phone: string | null;
    user_company_id: number | null;
    user_role_name: string;
    company_name: string | null;
    created_at: string;
    updated_at: string;
}

export interface CreateUserBody {
    user_role_id: number;
    user_first_name?: string;
    user_last_name?: string;
    user_email?: string;
    user_phone?: string;
    user_company_id?: number;
}

export interface UpdateUserBody {
    user_role_id?: number;
    user_first_name?: string;
    user_last_name?: string;
    user_email?: string;
    user_phone?: string;
    user_company_id?: number;
}