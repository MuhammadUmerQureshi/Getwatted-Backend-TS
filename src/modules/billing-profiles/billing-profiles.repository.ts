import type { Pool, PoolClient } from 'pg';
import { BaseRepository } from '../../database/base.repository.js';
import type { BillingProfile } from './billing-profiles.types.js';

const JOIN_QUERY = `
    SELECT
        bp.billing_profile_id,
        bp.billing_profile_user_id,
        bp.billing_profile_stripe_cus_id,
        bp.billing_profile_deleted_at,
        bp.created_at,
        bp.updated_at,
        u.user_email,
        u.user_first_name,
        u.user_last_name,
        u.user_company_id
    FROM billing_profiles bp
    JOIN users u ON u.user_id = bp.billing_profile_user_id
`;

export class BillingProfilesRepository extends BaseRepository {
    constructor(pool: Pool | PoolClient) {
        super(pool);
    }

    async findAll(): Promise<BillingProfile[]> {
        const result = await this.query<BillingProfile>(
            `${JOIN_QUERY} WHERE bp.billing_profile_deleted_at IS NULL ORDER BY bp.billing_profile_id`
        );
        return result.rows;
    }

    async findByCompanyId(companyId: number): Promise<BillingProfile[]> {
        const result = await this.query<BillingProfile>(
            `${JOIN_QUERY} WHERE u.user_company_id = $1 AND bp.billing_profile_deleted_at IS NULL ORDER BY bp.billing_profile_id`,
            [companyId]
        );
        return result.rows;
    }

    async findByUserId(userId: string): Promise<BillingProfile | null> {
        const result = await this.query<BillingProfile>(
            `${JOIN_QUERY} WHERE bp.billing_profile_user_id = $1 AND bp.billing_profile_deleted_at IS NULL`,
            [userId]
        );
        return result.rows[0] ?? null;
    }

    async findById(id: number): Promise<BillingProfile | null> {
        const result = await this.query<BillingProfile>(
            `${JOIN_QUERY} WHERE bp.billing_profile_id = $1 AND bp.billing_profile_deleted_at IS NULL`,
            [id]
        );
        return result.rows[0] ?? null;
    }

    async create(userId: string, stripeCusId: string): Promise<BillingProfile> {
        const result = await this.query<{ billing_profile_id: number }>(
            `INSERT INTO billing_profiles (billing_profile_user_id, billing_profile_stripe_cus_id)
             VALUES ($1, $2)
             RETURNING billing_profile_id`,
            [userId, stripeCusId]
        );
        return this.findById(result.rows[0].billing_profile_id) as Promise<BillingProfile>;
    }

    async softDelete(id: number): Promise<boolean> {
        const result = await this.query(
            `UPDATE billing_profiles
             SET billing_profile_deleted_at = NOW(), updated_at = NOW()
             WHERE billing_profile_id = $1 AND billing_profile_deleted_at IS NULL`,
            [id]
        );
        return (result.rowCount ?? 0) > 0;
    }

    async hasActivePaymentMethods(id: number): Promise<boolean> {
        const result = await this.query<{ count: string }>(
            `SELECT COUNT(*) AS count FROM payment_methods
             WHERE payment_method_profile_id = $1 AND payment_method_deleted_at IS NULL`,
            [id]
        );
        return parseInt(result.rows[0]?.count ?? '0', 10) > 0;
    }
}
