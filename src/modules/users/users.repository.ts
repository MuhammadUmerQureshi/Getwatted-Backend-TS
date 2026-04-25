import { BaseRepository } from '../../database/base.repository.js';
import type { User, UpdateUserBody } from './users.types.js';

const JOIN_QUERY = `
    SELECT
        u.user_id, u.user_role_id, u.user_first_name, u.user_last_name,
        u.user_email, u.user_phone, u.user_company_id,
        u.created_at, u.updated_at,
        ur.user_role_name,
        c.company_name
    FROM users u
    JOIN user_roles ur ON ur.user_role_id = u.user_role_id
    LEFT JOIN companies c ON c.company_id = u.user_company_id
`;

export class UsersRepository extends BaseRepository {
    async findAll(): Promise<User[]> {
        const result = await this.query<User>(`${JOIN_QUERY} ORDER BY u.created_at`);
        return result.rows;
    }

    async findByCompanyId(companyId: number): Promise<User[]> {
        const result = await this.query<User>(
            `${JOIN_QUERY} WHERE u.user_company_id = $1 ORDER BY u.created_at`,
            [companyId]
        );
        return result.rows;
    }

    async findById(id: string): Promise<User | null> {
        const result = await this.query<User>(
            `${JOIN_QUERY} WHERE u.user_id = $1`,
            [id]
        );
        return result.rows[0] ?? null;
    }

    async create(
        userId: string,
        userRoleId: number,
        companyId: number | null,
        firstName?: string,
        lastName?: string,
        email?: string,
        phone?: string
    ): Promise<User> {
        const result = await this.query<{ user_id: string }>(
            `INSERT INTO users (user_id, user_role_id, user_company_id, user_first_name, user_last_name, user_email, user_phone)
             VALUES ($1, $2, $3, $4, $5, $6, $7)
             RETURNING user_id`,
            [userId, userRoleId, companyId ?? null, firstName ?? null, lastName ?? null, email ?? null, phone ?? null]
        );
        return this.findById(result.rows[0].user_id) as Promise<User>;
    }

    async update(id: string, fields: UpdateUserBody): Promise<User | null> {
        const setClauses: string[] = [];
        const values: unknown[] = [];
        let idx = 1;

        if (fields.user_role_id !== undefined) { setClauses.push(`user_role_id = $${idx++}`); values.push(fields.user_role_id); }
        if (fields.user_first_name !== undefined) { setClauses.push(`user_first_name = $${idx++}`); values.push(fields.user_first_name); }
        if (fields.user_last_name !== undefined) { setClauses.push(`user_last_name = $${idx++}`); values.push(fields.user_last_name); }
        if (fields.user_email !== undefined) { setClauses.push(`user_email = $${idx++}`); values.push(fields.user_email); }
        if (fields.user_phone !== undefined) { setClauses.push(`user_phone = $${idx++}`); values.push(fields.user_phone); }
        if (fields.user_company_id !== undefined) { setClauses.push(`user_company_id = $${idx++}`); values.push(fields.user_company_id); }

        setClauses.push(`updated_at = NOW()`);
        values.push(id);

        await this.query(
            `UPDATE users SET ${setClauses.join(', ')} WHERE user_id = $${idx}`,
            values
        );
        return this.findById(id);
    }

    async delete(id: string): Promise<boolean> {
        const result = await this.query(
            'DELETE FROM users WHERE user_id = $1',
            [id]
        );
        return (result.rowCount ?? 0) > 0;
    }

    async findRoleNameById(roleId: number): Promise<string | null> {
        const result = await this.query<{ user_role_name: string }>(
            'SELECT user_role_name FROM user_roles WHERE user_role_id = $1',
            [roleId]
        );
        return result.rows[0]?.user_role_name ?? null;
    }
}