import { Pool } from 'pg';
import { BaseRepository } from '../../database/base.repository.js';
import { UserRole, CreateUserRoleBody, UpdateUserRoleBody } from './user-roles.types.js';

export class UserRoleRepository extends BaseRepository {
  constructor(pool: Pool) {
    super(pool);
  }

  findAll(): Promise<UserRole[]> {
    return this.query<UserRole>(`SELECT * FROM user_roles ORDER BY user_role_level`);
  }

  findById(id: number): Promise<UserRole | null> {
    return this.queryOne<UserRole>(
      `SELECT * FROM user_roles WHERE user_role_id = $1`,
      [id],
    );
  }

  create(body: CreateUserRoleBody): Promise<UserRole | null> {
    return this.queryOne<UserRole>(
      `INSERT INTO user_roles (user_role_name, user_role_level, role_scope)
       VALUES ($1, $2, $3)
       RETURNING *`,
      [body.user_role_name, body.user_role_level, body.role_scope],
    );
  }

  update(id: number, body: UpdateUserRoleBody): Promise<UserRole | null> {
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
    return this.queryOne<UserRole>(
      `UPDATE user_roles SET ${fields.join(', ')}, updated_at = NOW()
       WHERE user_role_id = $${idx}
       RETURNING *`,
      values,
    );
  }

  async delete(id: number): Promise<boolean> {
    const count = await this.execute(
      `DELETE FROM user_roles WHERE user_role_id = $1`,
      [id],
    );
    return count > 0;
  }
}
