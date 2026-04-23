import type { Pool, PoolClient } from 'pg';
import { BaseRepository } from '../../database/base.repository.js';
import type { PaymentMethod, UpdatePaymentMethodBody } from './payment-methods.types.js';

const JOIN_QUERY = `
    SELECT
        pm.payment_method_id,
        pm.payment_method_profile_id,
        pm.payment_method_stripe_pm_id,
        pm.payment_method_type,
        pm.payment_method_brand,
        pm.payment_method_last4,
        pm.payment_method_exp_month,
        pm.payment_method_exp_year,
        pm.payment_method_fingerprint,
        pm.payment_method_is_default,
        pm.payment_method_deleted_at,
        pm.created_at,
        pm.updated_at,
        bp.billing_profile_user_id,
        u.user_company_id
    FROM payment_methods pm
    JOIN billing_profiles bp ON bp.billing_profile_id = pm.payment_method_profile_id
    JOIN users u ON u.user_id = bp.billing_profile_user_id
`;

export class PaymentMethodsRepository extends BaseRepository {
    constructor(pool: Pool | PoolClient) {
        super(pool);
    }

    async findAll(): Promise<PaymentMethod[]> {
        const result = await this.query<PaymentMethod>(
            `${JOIN_QUERY} WHERE pm.payment_method_deleted_at IS NULL ORDER BY pm.payment_method_id`
        );
        return result.rows;
    }

    async findByCompanyId(companyId: number): Promise<PaymentMethod[]> {
        const result = await this.query<PaymentMethod>(
            `${JOIN_QUERY} WHERE u.user_company_id = $1 AND pm.payment_method_deleted_at IS NULL ORDER BY pm.payment_method_id`,
            [companyId]
        );
        return result.rows;
    }

    async findByUserId(userId: string): Promise<PaymentMethod[]> {
        const result = await this.query<PaymentMethod>(
            `${JOIN_QUERY} WHERE bp.billing_profile_user_id = $1 AND pm.payment_method_deleted_at IS NULL ORDER BY pm.payment_method_id`,
            [userId]
        );
        return result.rows;
    }

    async findById(id: number): Promise<PaymentMethod | null> {
        const result = await this.query<PaymentMethod>(
            `${JOIN_QUERY} WHERE pm.payment_method_id = $1 AND pm.payment_method_deleted_at IS NULL`,
            [id]
        );
        return result.rows[0] ?? null;
    }

    async findByStripeId(stripePmId: string): Promise<PaymentMethod | null> {
        const result = await this.query<PaymentMethod>(
            `${JOIN_QUERY} WHERE pm.payment_method_stripe_pm_id = $1`,
            [stripePmId]
        );
        return result.rows[0] ?? null;
    }

    async create(
        profileId: number,
        stripePmId: string,
        type: string,
        brand: string | null,
        last4: string | null,
        expMonth: number | null,
        expYear: number | null,
        fingerprint: string | null,
        isDefault: boolean
    ): Promise<PaymentMethod> {
        const result = await this.query<{ payment_method_id: number }>(
            `INSERT INTO payment_methods (
                payment_method_profile_id, payment_method_stripe_pm_id, payment_method_type,
                payment_method_brand, payment_method_last4,
                payment_method_exp_month, payment_method_exp_year,
                payment_method_fingerprint, payment_method_is_default
            ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
            RETURNING payment_method_id`,
            [profileId, stripePmId, type, brand, last4, expMonth, expYear, fingerprint, isDefault]
        );
        return this.findById(result.rows[0].payment_method_id) as Promise<PaymentMethod>;
    }

    async update(id: number, fields: UpdatePaymentMethodBody): Promise<PaymentMethod | null> {
        const setClauses: string[] = [];
        const values: unknown[] = [];
        let idx = 1;

        if (fields.payment_method_is_default !== undefined) {
            setClauses.push(`payment_method_is_default = $${idx++}`);
            values.push(fields.payment_method_is_default);
        }

        setClauses.push(`updated_at = NOW()`);
        values.push(id);

        await this.query(
            `UPDATE payment_methods SET ${setClauses.join(', ')} WHERE payment_method_id = $${idx}`,
            values
        );
        return this.findById(id);
    }

    async clearDefaults(profileId: number): Promise<void> {
        await this.query(
            `UPDATE payment_methods
             SET payment_method_is_default = FALSE, updated_at = NOW()
             WHERE payment_method_profile_id = $1
               AND payment_method_is_default = TRUE
               AND payment_method_deleted_at IS NULL`,
            [profileId]
        );
    }

    async softDelete(id: number): Promise<boolean> {
        const result = await this.query(
            `UPDATE payment_methods
             SET payment_method_deleted_at = NOW(), payment_method_is_default = FALSE, updated_at = NOW()
             WHERE payment_method_id = $1 AND payment_method_deleted_at IS NULL`,
            [id]
        );
        return (result.rowCount ?? 0) > 0;
    }

    async softDeleteByStripeId(stripePmId: string): Promise<void> {
        await this.query(
            `UPDATE payment_methods
             SET payment_method_deleted_at = NOW(), payment_method_is_default = FALSE, updated_at = NOW()
             WHERE payment_method_stripe_pm_id = $1 AND payment_method_deleted_at IS NULL`,
            [stripePmId]
        );
    }
}
