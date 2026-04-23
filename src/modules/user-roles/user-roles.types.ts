export interface UserRole {
    user_role_id: number;
    user_role_name: string;
    user_role_level: number;
    role_scope: 'system' | 'tenant';
    created_at: string;
    updated_at: string;
}

export interface CreateUserRoleBody {
    user_role_name: string;
    user_role_level: number;
    role_scope: 'system' | 'tenant';
}

export interface UpdateUserRoleBody {
    user_role_name?: string;
    user_role_level?: number;
    role_scope?: 'system' | 'tenant';
}
