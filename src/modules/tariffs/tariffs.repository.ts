import { BaseRepository } from '../../database/base.repository.js';
import type { Tariff, CreateTariffBody, UpdateTariffBody } from './tariffs.types.js';

const JOIN_QUERY = `
    SELECT
        t.tariffs_id,
        t.tariffs_company_id,
        t.tariffs_enabled,
        t.tariffs_name,
        t.tariffs_type,
        t.tariffs_per,
        t.tariffs_rate_daytime,
        t.tariffs_rate_nighttime,
        t.tariffs_daytime_from,
        t.tariffs_daytime_to,
        t.tariffs_nighttime_from,
        t.tariffs_nighttime_to,
        t.tariffs_fixed_start_fee,
        t.tariffs_idle_charging_fee,
        t.tariffs_idle_apply_after_sec,
        t.created_at,
        t.updated_at,
        c.company_name
    FROM tariffs t
    JOIN companies c ON c.company_id = t.tariffs_company_id
`;

export class TariffsRepository extends BaseRepository {
    async findAll(): Promise<Tariff[]> {
        const result = await this.query<Tariff>(`${JOIN_QUERY} ORDER BY t.tariffs_id`);
        return result.rows;
    }

    async findByCompanyId(companyId: number): Promise<Tariff[]> {
        const result = await this.query<Tariff>(
            `${JOIN_QUERY} WHERE t.tariffs_company_id = $1 ORDER BY t.tariffs_id`,
            [companyId]
        );
        return result.rows;
    }

    async findById(id: number): Promise<Tariff | null> {
        const result = await this.query<Tariff>(
            `${JOIN_QUERY} WHERE t.tariffs_id = $1`,
            [id]
        );
        return result.rows[0] ?? null;
    }

    async create(companyId: number, body: CreateTariffBody): Promise<Tariff> {
        const result = await this.query<{ tariffs_id: number }>(
            `INSERT INTO tariffs (
                tariffs_company_id, tariffs_name, tariffs_enabled,
                tariffs_type, tariffs_per,
                tariffs_rate_daytime, tariffs_rate_nighttime,
                tariffs_daytime_from, tariffs_daytime_to,
                tariffs_nighttime_from, tariffs_nighttime_to,
                tariffs_fixed_start_fee, tariffs_idle_charging_fee, tariffs_idle_apply_after_sec
            ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
            RETURNING tariffs_id`,
            [
                companyId,
                body.tariffs_name,
                body.tariffs_enabled ?? false,
                body.tariffs_type ?? null,
                body.tariffs_per ?? null,
                body.tariffs_rate_daytime ?? null,
                body.tariffs_rate_nighttime ?? null,
                body.tariffs_daytime_from ?? null,
                body.tariffs_daytime_to ?? null,
                body.tariffs_nighttime_from ?? null,
                body.tariffs_nighttime_to ?? null,
                body.tariffs_fixed_start_fee ?? null,
                body.tariffs_idle_charging_fee ?? null,
                body.tariffs_idle_apply_after_sec ?? null,
            ]
        );
        return this.findById(result.rows[0].tariffs_id) as Promise<Tariff>;
    }

    async update(id: number, fields: UpdateTariffBody): Promise<Tariff | null> {
        const setClauses: string[] = [];
        const values: unknown[] = [];
        let idx = 1;

        if (fields.tariffs_name !== undefined)              { setClauses.push(`tariffs_name = $${idx++}`);              values.push(fields.tariffs_name); }
        if (fields.tariffs_company_id !== undefined)        { setClauses.push(`tariffs_company_id = $${idx++}`);        values.push(fields.tariffs_company_id); }
        if (fields.tariffs_enabled !== undefined)           { setClauses.push(`tariffs_enabled = $${idx++}`);           values.push(fields.tariffs_enabled); }
        if (fields.tariffs_type !== undefined)              { setClauses.push(`tariffs_type = $${idx++}`);              values.push(fields.tariffs_type); }
        if (fields.tariffs_per !== undefined)               { setClauses.push(`tariffs_per = $${idx++}`);               values.push(fields.tariffs_per); }
        if (fields.tariffs_rate_daytime !== undefined)      { setClauses.push(`tariffs_rate_daytime = $${idx++}`);      values.push(fields.tariffs_rate_daytime); }
        if (fields.tariffs_rate_nighttime !== undefined)    { setClauses.push(`tariffs_rate_nighttime = $${idx++}`);    values.push(fields.tariffs_rate_nighttime); }
        if (fields.tariffs_daytime_from !== undefined)      { setClauses.push(`tariffs_daytime_from = $${idx++}`);      values.push(fields.tariffs_daytime_from); }
        if (fields.tariffs_daytime_to !== undefined)        { setClauses.push(`tariffs_daytime_to = $${idx++}`);        values.push(fields.tariffs_daytime_to); }
        if (fields.tariffs_nighttime_from !== undefined)    { setClauses.push(`tariffs_nighttime_from = $${idx++}`);    values.push(fields.tariffs_nighttime_from); }
        if (fields.tariffs_nighttime_to !== undefined)      { setClauses.push(`tariffs_nighttime_to = $${idx++}`);      values.push(fields.tariffs_nighttime_to); }
        if (fields.tariffs_fixed_start_fee !== undefined)   { setClauses.push(`tariffs_fixed_start_fee = $${idx++}`);   values.push(fields.tariffs_fixed_start_fee); }
        if (fields.tariffs_idle_charging_fee !== undefined) { setClauses.push(`tariffs_idle_charging_fee = $${idx++}`); values.push(fields.tariffs_idle_charging_fee); }
        if (fields.tariffs_idle_apply_after_sec !== undefined)  { setClauses.push(`tariffs_idle_apply_after_sec = $${idx++}`);  values.push(fields.tariffs_idle_apply_after_sec); }

        setClauses.push(`updated_at = NOW()`);
        values.push(id);

        await this.query(
            `UPDATE tariffs SET ${setClauses.join(', ')} WHERE tariffs_id = $${idx}`,
            values
        );
        return this.findById(id);
    }

    async delete(id: number): Promise<boolean> {
        const result = await this.query(
            'DELETE FROM tariffs WHERE tariffs_id = $1',
            [id]
        );
        return (result.rowCount ?? 0) > 0;
    }
}