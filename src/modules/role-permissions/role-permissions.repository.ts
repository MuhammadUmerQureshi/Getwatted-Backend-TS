import { Pool } from 'pg';
import { BaseRepository } from '../../database/base.repository.js';
import { RolePermission, CreateRolePermissionBody } from './role-permissions.types.js';

export class RolePermissionRepository extends BaseRepository {
  constructor(pool: Pool) {
    super(pool);
  }

  findAll(): Promise<RolePermission[]> {
    return this.query<RolePermission>(
      `SELECT rp.role_permission_id, rp.role_id, rp.permission_id,
              ur.user_role_name, p.permission_key
       FROM   role_permissions rp
       JOIN   user_roles ur  ON ur.user_role_id   = rp.role_id
       JOIN   permissions p  ON p.permission_id   = rp.permission_id
       ORDER  BY ur.user_role_name, p.permission_key`,
    );
  }

  create(body: CreateRolePermissionBody): Promise<RolePermission | null> {
    return this.queryOne<RolePermission>(
      `WITH inserted AS (
         INSERT INTO role_permissions (role_id, permission_id)
         VALUES ($1, $2)
         RETURNING *
       )
       SELECT i.role_permission_id, i.role_id, i.permission_id,
              ur.user_role_name, p.permission_key
       FROM   inserted i
       JOIN   user_roles ur ON ur.user_role_id  = i.role_id
       JOIN   permissions p ON p.permission_id  = i.permission_id`,
      [body.role_id, body.permission_id],
    );
  }

  async delete(id: number): Promise<boolean> {
    const count = await this.execute(
      `DELETE FROM role_permissions WHERE role_permission_id = $1`,
      [id],
    );
    return count > 0;
  }
}
