import { Pool } from 'pg';
import { BaseRepository } from '../../database/base.repository.js';
import { Permission, CreatePermissionBody, UpdatePermissionBody } from './permissions.types.js';

export class PermissionRepository extends BaseRepository {
  constructor(pool: Pool) {
    super(pool);
  }

  findAll(): Promise<Permission[]> {
    return this.query<Permission>(
      `SELECT * FROM permissions ORDER BY resource_name, operation`,
    );
  }

  findById(id: number): Promise<Permission | null> {
    return this.queryOne<Permission>(
      `SELECT * FROM permissions WHERE permission_id = $1`,
      [id],
    );
  }

  create(body: CreatePermissionBody): Promise<Permission | null> {
    return this.queryOne<Permission>(
      `INSERT INTO permissions (resource_name, operation, permission_key)
       VALUES ($1, $2, $3)
       RETURNING *`,
      [body.resource_name, body.operation, body.permission_key],
    );
  }

  update(id: number, body: UpdatePermissionBody): Promise<Permission | null> {
    const fields: string[] = [];
    const values: unknown[] = [];
    let idx = 1;

    for (const [key, val] of Object.entries(body)) {
      if (val !== undefined) {
        fields.push(`${key} = $${idx++}`);
        values.push(val);
      }
    }

    if (fields.length === 0) return Promise.resolve(null);

    values.push(id);
    return this.queryOne<Permission>(
      `UPDATE permissions SET ${fields.join(', ')}
       WHERE permission_id = $${idx}
       RETURNING *`,
      values,
    );
  }

  async delete(id: number): Promise<boolean> {
    const count = await this.execute(
      `DELETE FROM permissions WHERE permission_id = $1`,
      [id],
    );
    return count > 0;
  }
}
