import { BaseRepository } from '../../database/base.repository.js';
import type { UserRole, CreateUserRoleBody, UpdateUserRoleBody } from './user-roles.types.js';

export class UserRolesRepository extends BaseRepository {
    async findAll(): Promise<UserRole[]> {
        const result = await this.query<UserRole>(
            'SELECT * FROM user_roles ORDER BY user_role_id'
        );
        return result.rows;
    }

    async findById(id: number): Promise<UserRole | null> {
        const result = await this.query<UserRole>(
            'SELECT * FROM user_roles WHERE user_role_id = $1',
            [id]
        );
        return result.rows[0] ?? null;
    }

    async create(body: CreateUserRoleBody): Promise<UserRole> {
        const result = await this.query<UserRole>(
            `INSERT INTO user_roles (user_role_name, user_role_level, role_scope)
             VALUES ($1, $2, $3)
             RETURNING *`,
            [body.user_role_name, body.user_role_level, body.role_scope]
        );
        return result.rows[0];
    }

    async update(id: number, body: UpdateUserRoleBody): Promise<UserRole | null> {
        const fields: string[] = [];
        const values: unknown[] = [];
        let paramIndex = 1;

        if (body.user_role_name !== undefined) {
            fields.push(`user_role_name = $${paramIndex++}`);
            values.push(body.user_role_name);
        }
        if (body.user_role_level !== undefined) {
            fields.push(`user_role_level = $${paramIndex++}`);
            values.push(body.user_role_level);
        }
        if (body.role_scope !== undefined) {
            fields.push(`role_scope = $${paramIndex++}`);
            values.push(body.role_scope);
        }

        if (fields.length === 0) return this.findById(id);

        fields.push('updated_at = NOW()');
        values.push(id);

        const result = await this.query<UserRole>(
            `UPDATE user_roles SET ${fields.join(', ')} WHERE user_role_id = $${paramIndex} RETURNING *`,
            values
        );
        return result.rows[0] ?? null;
    }

    async delete(id: number): Promise<boolean> {
        const result = await this.query(
            'DELETE FROM user_roles WHERE user_role_id = $1',
            [id]
        );
        return (result.rowCount ?? 0) > 0;
    }
}