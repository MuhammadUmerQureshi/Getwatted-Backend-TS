import { BaseRepository } from '../../database/base.repository.js';
import type { Permission } from './permissions.types.js';

export class PermissionsRepository extends BaseRepository {
    async findAll(): Promise<Permission[]> {
        const result = await this.query<Permission>(
            'SELECT * FROM permissions ORDER BY permission_id'
        );
        return result.rows;
    }

    async findById(id: number): Promise<Permission | null> {
        const result = await this.query<Permission>(
            'SELECT * FROM permissions WHERE permission_id = $1',
            [id]
        );
        return result.rows[0] ?? null;
    }

    async create(resourceName: string, operation: string, permissionKey: string): Promise<Permission> {
        const result = await this.query<Permission>(
            `INSERT INTO permissions (resource_name, operation, permission_key)
             VALUES ($1, $2, $3)
             RETURNING *`,
            [resourceName, operation, permissionKey]
        );
        return result.rows[0];
    }

    async update(id: number, resourceName: string, operation: string, permissionKey: string): Promise<Permission | null> {
        const result = await this.query<Permission>(
            `UPDATE permissions
             SET resource_name = $1, operation = $2, permission_key = $3
             WHERE permission_id = $4
             RETURNING *`,
            [resourceName, operation, permissionKey, id]
        );
        return result.rows[0] ?? null;
    }

    async delete(id: number): Promise<boolean> {
        const result = await this.query(
            'DELETE FROM permissions WHERE permission_id = $1',
            [id]
        );
        return (result.rowCount ?? 0) > 0;
    }
}