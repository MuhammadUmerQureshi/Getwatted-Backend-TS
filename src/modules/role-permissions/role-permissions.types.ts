export interface RolePermission {
    role_permission_id: number;
    user_role_id: number;
    permission_id: number;
    user_role_name: string;
    permission_key: string;
}

export interface CreateRolePermissionBody {
    user_role_id: number;
    permission_id: number;
}
