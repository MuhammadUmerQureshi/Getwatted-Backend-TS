export interface Permission {
  permission_id: number;
  resource_name: string;
  operation: 'create' | 'read' | 'update' | 'delete';
  permission_key: string;
}

export interface CreatePermissionBody {
  resource_name: string;
  operation: 'create' | 'read' | 'update' | 'delete';
  permission_key: string;
}

export interface UpdatePermissionBody {
  resource_name?: string;
  operation?: 'create' | 'read' | 'update' | 'delete';
  permission_key?: string;
}
