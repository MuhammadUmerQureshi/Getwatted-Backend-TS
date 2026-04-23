import { BaseRepository } from '../../database/base.repository.js';
import type { Connector, CreateConnectorBody, UpdateConnectorBody } from './connectors.types.js';

const JOIN_QUERY = `
    SELECT
        conn.connector_id,
        conn.connector_company_id,
        conn.connector_site_id,
        conn.connector_charger_id,
        conn.connector_type,
        conn.connector_enabled,
        conn.connector_status,
        conn.connector_max_volt,
        conn.connector_max_amp,
        conn.created_at,
        conn.updated_at,
        co.company_name,
        s.site_name,
        ch.charger_name
    FROM connectors conn
    JOIN companies co ON co.company_id = conn.connector_company_id
    JOIN sites s ON s.site_id = conn.connector_site_id
    JOIN chargers ch ON ch.charger_id = conn.connector_charger_id
        AND ch.charger_company_id = conn.connector_company_id
        AND ch.charger_site_id = conn.connector_site_id
`;

export class ConnectorsRepository extends BaseRepository {
    async findAll(): Promise<Connector[]> {
        const result = await this.query<Connector>(
            `${JOIN_QUERY} ORDER BY conn.connector_company_id, conn.connector_site_id, conn.connector_charger_id, conn.connector_id`
        );
        return result.rows;
    }

    async findByCompanyId(companyId: number): Promise<Connector[]> {
        const result = await this.query<Connector>(
            `${JOIN_QUERY} WHERE conn.connector_company_id = $1 ORDER BY conn.connector_site_id, conn.connector_charger_id, conn.connector_id`,
            [companyId]
        );
        return result.rows;
    }

    async findById(siteId: number, chargerId: number, connectorId: number, companyId: number): Promise<Connector | null> {
        const result = await this.query<Connector>(
            `${JOIN_QUERY} WHERE conn.connector_id = $1 AND conn.connector_company_id = $2 AND conn.connector_site_id = $3 AND conn.connector_charger_id = $4`,
            [connectorId, companyId, siteId, chargerId]
        );
        return result.rows[0] ?? null;
    }

    async create(companyId: number, body: CreateConnectorBody): Promise<Connector> {
        await this.query(
            `INSERT INTO connectors (
                connector_id, connector_company_id, connector_site_id, connector_charger_id,
                connector_type, connector_enabled, connector_status,
                connector_max_volt, connector_max_amp
            ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
            [
                body.connector_id, companyId, body.connector_site_id, body.connector_charger_id,
                body.connector_type ?? null,
                body.connector_enabled ?? true,
                body.connector_status ?? null,
                body.connector_max_volt ?? null,
                body.connector_max_amp ?? null,
            ]
        );
        return this.findById(body.connector_site_id, body.connector_charger_id, body.connector_id, companyId) as Promise<Connector>;
    }

    async update(siteId: number, chargerId: number, connectorId: number, companyId: number, fields: UpdateConnectorBody): Promise<Connector | null> {
        const setClauses: string[] = [];
        const values: unknown[] = [];
        let idx = 1;

        if (fields.connector_type !== undefined)    { setClauses.push(`connector_type = $${idx++}`);    values.push(fields.connector_type); }
        if (fields.connector_enabled !== undefined) { setClauses.push(`connector_enabled = $${idx++}`); values.push(fields.connector_enabled); }
        if (fields.connector_status !== undefined)  { setClauses.push(`connector_status = $${idx++}`);  values.push(fields.connector_status); }
        if (fields.connector_max_volt !== undefined) { setClauses.push(`connector_max_volt = $${idx++}`); values.push(fields.connector_max_volt); }
        if (fields.connector_max_amp !== undefined)  { setClauses.push(`connector_max_amp = $${idx++}`);  values.push(fields.connector_max_amp); }

        setClauses.push(`updated_at = NOW()`);
        values.push(connectorId, companyId, siteId, chargerId);

        await this.query(
            `UPDATE connectors SET ${setClauses.join(', ')} WHERE connector_id = $${idx} AND connector_company_id = $${idx + 1} AND connector_site_id = $${idx + 2} AND connector_charger_id = $${idx + 3}`,
            values
        );
        return this.findById(siteId, chargerId, connectorId, companyId);
    }

    async findCompanyId(siteId: number, chargerId: number, connectorId: number): Promise<number | null> {
        const result = await this.query<{ connector_company_id: number }>(
            'SELECT connector_company_id FROM connectors WHERE connector_id = $1 AND connector_site_id = $2 AND connector_charger_id = $3 LIMIT 1',
            [connectorId, siteId, chargerId]
        );
        return result.rows[0]?.connector_company_id ?? null;
    }

    async delete(siteId: number, chargerId: number, connectorId: number, companyId: number): Promise<boolean> {
        const result = await this.query(
            'DELETE FROM connectors WHERE connector_id = $1 AND connector_company_id = $2 AND connector_site_id = $3 AND connector_charger_id = $4',
            [connectorId, companyId, siteId, chargerId]
        );
        return (result.rowCount ?? 0) > 0;
    }
}