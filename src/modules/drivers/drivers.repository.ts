import { BaseRepository } from '../../database/base.repository.js';
import type { Driver, UpdateDriverBody } from './drivers.types.js';

const JOIN_QUERY = `
    SELECT
        d.driver_id,
        d.driver_user_id,
        d.driver_group_id,
        d.driver_notif_actions,
        d.driver_notif_payments,
        d.driver_notif_system,
        d.created_at,
        d.updated_at,
        u.user_first_name,
        u.user_last_name,
        u.user_email,
        u.user_phone,
        u.user_company_id,
        c.company_name,
        dg.drivers_group_name
    FROM drivers d
    JOIN users u ON u.user_id = d.driver_user_id
    LEFT JOIN companies c ON c.company_id = u.user_company_id
    LEFT JOIN drivers_group dg ON dg.drivers_group_id = d.driver_group_id
`;

export class DriversRepository extends BaseRepository {
    async findAll(): Promise<Driver[]> {
        const result = await this.query<Driver>(`${JOIN_QUERY} ORDER BY d.driver_id`);
        return result.rows;
    }

    async findByCompanyId(companyId: number): Promise<Driver[]> {
        const result = await this.query<Driver>(
            `${JOIN_QUERY} WHERE u.user_company_id = $1 ORDER BY d.driver_id`,
            [companyId]
        );
        return result.rows;
    }

    async findById(id: number): Promise<Driver | null> {
        const result = await this.query<Driver>(
            `${JOIN_QUERY} WHERE d.driver_id = $1`,
            [id]
        );
        return result.rows[0] ?? null;
    }

    async findByUserId(userId: string): Promise<Driver | null> {
        const result = await this.query<Driver>(
            `${JOIN_QUERY} WHERE d.driver_user_id = $1`,
            [userId]
        );
        return result.rows[0] ?? null;
    }

    async create(userId: string): Promise<Driver> {
        const result = await this.query<{ driver_id: number }>(
            `INSERT INTO drivers (driver_user_id) VALUES ($1) RETURNING driver_id`,
            [userId]
        );
        return this.findById(result.rows[0].driver_id) as Promise<Driver>;
    }

    async deleteByUserId(userId: string): Promise<boolean> {
        const result = await this.query(
            'DELETE FROM drivers WHERE driver_user_id = $1',
            [userId]
        );
        return (result.rowCount ?? 0) > 0;
    }

    async findGroupCompanyId(groupId: number): Promise<number | null> {
        const result = await this.query<{ drivers_group_company_id: number }>(
            'SELECT drivers_group_company_id FROM drivers_group WHERE drivers_group_id = $1',
            [groupId]
        );
        return result.rows[0]?.drivers_group_company_id ?? null;
    }

    async update(id: number, fields: UpdateDriverBody): Promise<Driver | null> {
        const setClauses: string[] = [];
        const values: unknown[] = [];
        let idx = 1;

        if ('driver_group_id' in fields)                    { setClauses.push(`driver_group_id = $${idx++}`);      values.push(fields.driver_group_id ?? null); }
        if (fields.driver_notif_actions !== undefined)      { setClauses.push(`driver_notif_actions = $${idx++}`); values.push(fields.driver_notif_actions); }
        if (fields.driver_notif_payments !== undefined)     { setClauses.push(`driver_notif_payments = $${idx++}`); values.push(fields.driver_notif_payments); }
        if (fields.driver_notif_system !== undefined)       { setClauses.push(`driver_notif_system = $${idx++}`);  values.push(fields.driver_notif_system); }

        setClauses.push(`updated_at = NOW()`);
        values.push(id);

        await this.query(
            `UPDATE drivers SET ${setClauses.join(', ')} WHERE driver_id = $${idx}`,
            values
        );
        return this.findById(id);
    }

    async delete(id: number): Promise<boolean> {
        const result = await this.query(
            'DELETE FROM drivers WHERE driver_id = $1',
            [id]
        );
        return (result.rowCount ?? 0) > 0;
    }
}