import { BaseRepository } from '../../database/base.repository.js';
import type { RolePermission } from './role-permissions.types.js';

const joinQuery = `
    SELECT
        rp.role_permission_id,
        rp.user_role_id,
        rp.permission_id,
        ur.user_role_name,
        p.permission_key
    FROM role_permissions rp
    JOIN user_roles ur ON ur.user_role_id = rp.user_role_id
    JOIN permissions p ON p.permission_id = rp.permission_id
`;

export class RolePermissionsRepository extends BaseRepository {
    async findAll(): Promise<RolePermission[]> {
        const result = await this.query<RolePermission>(
            `${joinQuery} ORDER BY rp.role_permission_id`
        );
        return result.rows;
    }

    async findById(id: number): Promise<RolePermission | null> {
        const result = await this.query<RolePermission>(
            `${joinQuery} WHERE rp.role_permission_id = $1`,
            [id]
        );
        return result.rows[0] ?? null;
    }

    async create(userRoleId: number, permissionId: number): Promise<number> {
        const result = await this.query<{ role_permission_id: number }>(
            `INSERT INTO role_permissions (user_role_id, permission_id)
             VALUES ($1, $2)
             RETURNING role_permission_id`,
            [userRoleId, permissionId]
        );
        return result.rows[0].role_permission_id;
    }

    async delete(id: number): Promise<boolean> {
        const result = await this.query(
            'DELETE FROM role_permissions WHERE role_permission_id = $1',
            [id]
        );
        return (result.rowCount ?? 0) > 0;
    }
}
