import { BaseRepository } from '../../database/base.repository.js';
import type { SiteGroup, UpdateSiteGroupBody } from './site-groups.types.js';

const JOIN_QUERY = `
    SELECT
        sg.sites_group_id,
        sg.sites_group_company_id,
        sg.sites_group_name,
        sg.sites_group_enabled,
        sg.created_at,
        sg.updated_at,
        c.company_name
    FROM sites_group sg
    JOIN companies c ON c.company_id = sg.sites_group_company_id
`;

export class SiteGroupsRepository extends BaseRepository {
    async findAll(): Promise<SiteGroup[]> {
        const result = await this.query<SiteGroup>(`${JOIN_QUERY} ORDER BY sg.sites_group_id`);
        return result.rows;
    }

    async findByCompanyId(companyId: number): Promise<SiteGroup[]> {
        const result = await this.query<SiteGroup>(
            `${JOIN_QUERY} WHERE sg.sites_group_company_id = $1 ORDER BY sg.sites_group_id`,
            [companyId]
        );
        return result.rows;
    }

    async findById(id: number): Promise<SiteGroup | null> {
        const result = await this.query<SiteGroup>(
            `${JOIN_QUERY} WHERE sg.sites_group_id = $1`,
            [id]
        );
        return result.rows[0] ?? null;
    }

    async create(
        companyId: number,
        groupName: string,
        enabled?: boolean
    ): Promise<SiteGroup> {
        const result = await this.query<{ sites_group_id: number }>(
            `INSERT INTO sites_group (sites_group_company_id, sites_group_name, sites_group_enabled)
             VALUES ($1, $2, $3)
             RETURNING sites_group_id`,
            [companyId, groupName, enabled ?? false]
        );
        return this.findById(result.rows[0].sites_group_id) as Promise<SiteGroup>;
    }

    async update(id: number, fields: UpdateSiteGroupBody): Promise<SiteGroup | null> {
        const setClauses: string[] = [];
        const values: unknown[] = [];
        let idx = 1;

        if (fields.sites_group_name !== undefined) { setClauses.push(`sites_group_name = $${idx++}`); values.push(fields.sites_group_name); }
        if (fields.sites_group_enabled !== undefined) { setClauses.push(`sites_group_enabled = $${idx++}`); values.push(fields.sites_group_enabled); }
        if (fields.sites_group_company_id !== undefined) { setClauses.push(`sites_group_company_id = $${idx++}`); values.push(fields.sites_group_company_id); }

        setClauses.push(`updated_at = NOW()`);
        values.push(id);

        await this.query(
            `UPDATE sites_group SET ${setClauses.join(', ')} WHERE sites_group_id = $${idx}`,
            values
        );
        return this.findById(id);
    }

    async findByManagerUserId(managerUserId: string): Promise<SiteGroup[]> {
        const result = await this.query<SiteGroup>(
            `${JOIN_QUERY}
             JOIN sites_group_managers m ON m.site_group_id = sg.sites_group_id
             WHERE m.manager_user_id = $1 AND m.sites_group_manager_is_active = true
             ORDER BY sg.sites_group_id`,
            [managerUserId]
        );
        return result.rows;
    }

    async isManagerAssignedToGroup(managerUserId: string, groupId: number): Promise<boolean> {
        const result = await this.query<{ exists: boolean }>(
            `SELECT EXISTS (
                SELECT 1 FROM sites_group_managers
                WHERE manager_user_id = $1 AND site_group_id = $2 AND sites_group_manager_is_active = true
             ) AS exists`,
            [managerUserId, groupId]
        );
        return result.rows[0]?.exists ?? false;
    }

    async delete(id: number): Promise<boolean> {
        const result = await this.query(
            'DELETE FROM sites_group WHERE sites_group_id = $1',
            [id]
        );
        return (result.rowCount ?? 0) > 0;
    }
}