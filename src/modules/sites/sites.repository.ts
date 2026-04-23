import { BaseRepository } from '../../database/base.repository.js';
import type { Site, CreateSiteBody, UpdateSiteBody } from './sites.types.js';

const JOIN_QUERY = `
    SELECT
        s.site_id,
        s.site_company_id,
        s.site_enabled,
        s.site_name,
        s.site_group_id,
        s.site_address,
        s.site_city,
        s.site_region,
        s.site_country,
        s.site_zip_code,
        s.site_latitude,
        s.site_longitude,
        s.site_tax_rate,
        s.site_contact_name,
        s.site_contact_phone,
        s.site_contact_email,
        s.created_at,
        s.updated_at,
        c.company_name,
        sg.sites_group_name
    FROM sites s
    JOIN companies c ON c.company_id = s.site_company_id
    JOIN sites_group sg ON sg.sites_group_id = s.site_group_id
`;

export class SitesRepository extends BaseRepository {
    async findAll(): Promise<Site[]> {
        const result = await this.query<Site>(`${JOIN_QUERY} ORDER BY s.site_id`);
        return result.rows;
    }

    async findByCompanyId(companyId: number): Promise<Site[]> {
        const result = await this.query<Site>(
            `${JOIN_QUERY} WHERE s.site_company_id = $1 ORDER BY s.site_id`,
            [companyId]
        );
        return result.rows;
    }

    async findById(id: number): Promise<Site | null> {
        const result = await this.query<Site>(
            `${JOIN_QUERY} WHERE s.site_id = $1`,
            [id]
        );
        return result.rows[0] ?? null;
    }

    async findByManagerUserId(managerUserId: string): Promise<Site[]> {
        const result = await this.query<Site>(
            `${JOIN_QUERY}
             JOIN sites_group_managers m ON m.site_group_id = s.site_group_id
             WHERE m.manager_user_id = $1 AND m.sites_group_manager_is_active = true
             ORDER BY s.site_id`,
            [managerUserId]
        );
        return result.rows;
    }

    async isManagerAssignedToSite(managerUserId: string, siteId: number): Promise<boolean> {
        const result = await this.query<{ exists: boolean }>(
            `SELECT EXISTS (
                SELECT 1
                FROM sites_group_managers m
                JOIN sites s ON s.site_group_id = m.site_group_id
                WHERE m.manager_user_id = $1 AND m.sites_group_manager_is_active = true AND s.site_id = $2
             ) AS exists`,
            [managerUserId, siteId]
        );
        return result.rows[0]?.exists ?? false;
    }

    async findGroupCompanyId(groupId: number): Promise<number | null> {
        const result = await this.query<{ sites_group_company_id: number }>(
            'SELECT sites_group_company_id FROM sites_group WHERE sites_group_id = $1',
            [groupId]
        );
        return result.rows[0]?.sites_group_company_id ?? null;
    }

    async create(companyId: number, body: CreateSiteBody): Promise<Site> {
        const result = await this.query<{ site_id: number }>(
            `INSERT INTO sites (
                site_company_id, site_name, site_group_id, site_enabled,
                site_address, site_city, site_region, site_country, site_zip_code,
                site_latitude, site_longitude, site_tax_rate,
                site_contact_name, site_contact_phone, site_contact_email
            ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)
            RETURNING site_id`,
            [
                companyId,
                body.site_name,
                body.site_group_id,
                body.site_enabled ?? false,
                body.site_address ?? null,
                body.site_city ?? null,
                body.site_region ?? null,
                body.site_country ?? null,
                body.site_zip_code ?? null,
                body.site_latitude ?? null,
                body.site_longitude ?? null,
                body.site_tax_rate ?? null,
                body.site_contact_name ?? null,
                body.site_contact_phone ?? null,
                body.site_contact_email ?? null,
            ]
        );
        return this.findById(result.rows[0].site_id) as Promise<Site>;
    }

    async update(id: number, fields: UpdateSiteBody): Promise<Site | null> {
        const setClauses: string[] = [];
        const values: unknown[] = [];
        let idx = 1;

        if (fields.site_name !== undefined) { setClauses.push(`site_name = $${idx++}`); values.push(fields.site_name); }
        if (fields.site_group_id !== undefined) { setClauses.push(`site_group_id = $${idx++}`); values.push(fields.site_group_id); }
        if (fields.site_company_id !== undefined) { setClauses.push(`site_company_id = $${idx++}`); values.push(fields.site_company_id); }
        if (fields.site_enabled !== undefined) { setClauses.push(`site_enabled = $${idx++}`); values.push(fields.site_enabled); }
        if (fields.site_address !== undefined) { setClauses.push(`site_address = $${idx++}`); values.push(fields.site_address); }
        if (fields.site_city !== undefined) { setClauses.push(`site_city = $${idx++}`); values.push(fields.site_city); }
        if (fields.site_region !== undefined) { setClauses.push(`site_region = $${idx++}`); values.push(fields.site_region); }
        if (fields.site_country !== undefined) { setClauses.push(`site_country = $${idx++}`); values.push(fields.site_country); }
        if (fields.site_zip_code !== undefined) { setClauses.push(`site_zip_code = $${idx++}`); values.push(fields.site_zip_code); }
        if (fields.site_latitude !== undefined) { setClauses.push(`site_latitude = $${idx++}`); values.push(fields.site_latitude); }
        if (fields.site_longitude !== undefined) { setClauses.push(`site_longitude = $${idx++}`); values.push(fields.site_longitude); }
        if (fields.site_tax_rate !== undefined) { setClauses.push(`site_tax_rate = $${idx++}`); values.push(fields.site_tax_rate); }
        if (fields.site_contact_name !== undefined) { setClauses.push(`site_contact_name = $${idx++}`); values.push(fields.site_contact_name); }
        if (fields.site_contact_phone !== undefined) { setClauses.push(`site_contact_phone = $${idx++}`); values.push(fields.site_contact_phone); }
        if (fields.site_contact_email !== undefined) { setClauses.push(`site_contact_email = $${idx++}`); values.push(fields.site_contact_email); }

        setClauses.push(`updated_at = NOW()`);
        values.push(id);

        await this.query(
            `UPDATE sites SET ${setClauses.join(', ')} WHERE site_id = $${idx}`,
            values
        );
        return this.findById(id);
    }

    async delete(id: number): Promise<boolean> {
        const result = await this.query(
            'DELETE FROM sites WHERE site_id = $1',
            [id]
        );
        return (result.rowCount ?? 0) > 0;
    }
}