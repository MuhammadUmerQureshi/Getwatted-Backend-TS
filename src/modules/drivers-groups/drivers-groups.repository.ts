import { BaseRepository } from '../../database/base.repository.js';
import type { DriverGroup, CreateDriverGroupBody, UpdateDriverGroupBody } from './drivers-groups.types.js';

const JOIN_QUERY = `
    SELECT
        dg.drivers_group_id,
        dg.drivers_group_company_id,
        dg.drivers_group_name,
        dg.drivers_group_enabled,
        dg.drivers_group_tariff_id,
        dg.created_at,
        dg.updated_at,
        c.company_name,
        t.tariffs_name
    FROM drivers_group dg
    JOIN companies c ON c.company_id = dg.drivers_group_company_id
    LEFT JOIN tariffs t ON t.tariffs_id = dg.drivers_group_tariff_id
`;

export class DriverGroupsRepository extends BaseRepository {
    async findAll(): Promise<DriverGroup[]> {
        const result = await this.query<DriverGroup>(`${JOIN_QUERY} ORDER BY dg.drivers_group_id`);
        return result.rows;
    }

    async findByCompanyId(companyId: number): Promise<DriverGroup[]> {
        const result = await this.query<DriverGroup>(
            `${JOIN_QUERY} WHERE dg.drivers_group_company_id = $1 ORDER BY dg.drivers_group_id`,
            [companyId]
        );
        return result.rows;
    }

    async findById(id: number): Promise<DriverGroup | null> {
        const result = await this.query<DriverGroup>(
            `${JOIN_QUERY} WHERE dg.drivers_group_id = $1`,
            [id]
        );
        return result.rows[0] ?? null;
    }

    async findTariffCompanyId(tariffId: number): Promise<number | null> {
        const result = await this.query<{ tariffs_company_id: number }>(
            'SELECT tariffs_company_id FROM tariffs WHERE tariffs_id = $1',
            [tariffId]
        );
        return result.rows[0]?.tariffs_company_id ?? null;
    }

    async create(companyId: number, body: CreateDriverGroupBody): Promise<DriverGroup> {
        const result = await this.query<{ drivers_group_id: number }>(
            `INSERT INTO drivers_group (drivers_group_company_id, drivers_group_name, drivers_group_enabled, drivers_group_tariff_id)
             VALUES ($1, $2, $3, $4)
             RETURNING drivers_group_id`,
            [
                companyId,
                body.drivers_group_name,
                body.drivers_group_enabled ?? false,
                body.drivers_group_tariff_id ?? null,
            ]
        );
        return this.findById(result.rows[0].drivers_group_id) as Promise<DriverGroup>;
    }

    async update(id: number, fields: UpdateDriverGroupBody): Promise<DriverGroup | null> {
        const setClauses: string[] = [];
        const values: unknown[] = [];
        let idx = 1;

        if (fields.drivers_group_name !== undefined)    { setClauses.push(`drivers_group_name = $${idx++}`);    values.push(fields.drivers_group_name); }
        if (fields.drivers_group_company_id !== undefined) { setClauses.push(`drivers_group_company_id = $${idx++}`); values.push(fields.drivers_group_company_id); }
        if (fields.drivers_group_enabled !== undefined) { setClauses.push(`drivers_group_enabled = $${idx++}`); values.push(fields.drivers_group_enabled); }
        if ('drivers_group_tariff_id' in fields)         { setClauses.push(`drivers_group_tariff_id = $${idx++}`); values.push(fields.drivers_group_tariff_id ?? null); }

        setClauses.push(`updated_at = NOW()`);
        values.push(id);

        await this.query(
            `UPDATE drivers_group SET ${setClauses.join(', ')} WHERE drivers_group_id = $${idx}`,
            values
        );
        return this.findById(id);
    }

    async delete(id: number): Promise<boolean> {
        const result = await this.query(
            'DELETE FROM drivers_group WHERE drivers_group_id = $1',
            [id]
        );
        return (result.rowCount ?? 0) > 0;
    }
}