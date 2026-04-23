import { BaseRepository } from '../../database/base.repository.js';
import type { SiteGroupManager, CreateSiteGroupManagerBody } from './site-group-managers.types.js';

const JOIN_QUERY = `
    SELECT
        m.sites_group_manager_id,
        m.site_group_id,
        m.manager_user_id,
        m.assigned_at,
        m.sites_group_manager_is_active,
        m.updated_at,
        sg.sites_group_name,
        sg.sites_group_company_id,
        c.company_name,
        u.user_first_name  AS manager_first_name,
        u.user_last_name   AS manager_last_name,
        u.user_email       AS manager_email
    FROM sites_group_managers m
    JOIN sites_group sg ON sg.sites_group_id = m.site_group_id
    JOIN companies   c  ON c.company_id = sg.sites_group_company_id
    JOIN users       u  ON u.user_id = m.manager_user_id
`;

export class SiteGroupManagersRepository extends BaseRepository {
    async findAll(): Promise<SiteGroupManager[]> {
        const result = await this.query<SiteGroupManager>(`${JOIN_QUERY} ORDER BY m.sites_group_manager_id`);
        return result.rows;
    }

    async findByCompanyId(companyId: number): Promise<SiteGroupManager[]> {
        const result = await this.query<SiteGroupManager>(
            `${JOIN_QUERY} WHERE sg.sites_group_company_id = $1 ORDER BY m.sites_group_manager_id`,
            [companyId]
        );
        return result.rows;
    }

    async findByManagerUserId(managerUserId: string): Promise<SiteGroupManager[]> {
        const result = await this.query<SiteGroupManager>(
            `${JOIN_QUERY} WHERE m.manager_user_id = $1 AND m.sites_group_manager_is_active = true ORDER BY m.sites_group_manager_id`,
            [managerUserId]
        );
        return result.rows;
    }

    async findById(id: number): Promise<SiteGroupManager | null> {
        const result = await this.query<SiteGroupManager>(
            `${JOIN_QUERY} WHERE m.sites_group_manager_id = $1`,
            [id]
        );
        return result.rows[0] ?? null;
    }

    async create(body: CreateSiteGroupManagerBody): Promise<SiteGroupManager> {
        const result = await this.query<{ sites_group_manager_id: number }>(
            `INSERT INTO sites_group_managers (site_group_id, manager_user_id, sites_group_manager_is_active)
             VALUES ($1, $2, $3)
             RETURNING sites_group_manager_id`,
            [body.site_group_id, body.manager_user_id, body.sites_group_manager_is_active ?? true]
        );
        return this.findById(result.rows[0].sites_group_manager_id) as Promise<SiteGroupManager>;
    }

    async update(id: number, isActive: boolean): Promise<SiteGroupManager | null> {
        await this.query(
            `UPDATE sites_group_managers SET sites_group_manager_is_active = $1, updated_at = NOW() WHERE sites_group_manager_id = $2`,
            [isActive, id]
        );
        return this.findById(id);
    }

    async delete(id: number): Promise<boolean> {
        const result = await this.query(
            'DELETE FROM sites_group_managers WHERE sites_group_manager_id = $1',
            [id]
        );
        return (result.rowCount ?? 0) > 0;
    }

    async findGroupCompanyId(groupId: number): Promise<number | null> {
        const result = await this.query<{ sites_group_company_id: number }>(
            'SELECT sites_group_company_id FROM sites_group WHERE sites_group_id = $1',
            [groupId]
        );
        return result.rows[0]?.sites_group_company_id ?? null;
    }

    async findUserRoleName(userId: string): Promise<string | null> {
        const result = await this.query<{ user_role_name: string }>(
            `SELECT ur.user_role_name
             FROM users u
             JOIN user_roles ur ON ur.user_role_id = u.user_role_id
             WHERE u.user_id = $1`,
            [userId]
        );
        return result.rows[0]?.user_role_name ?? null;
    }
}