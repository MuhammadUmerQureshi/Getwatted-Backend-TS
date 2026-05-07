/**
 * Database access layer for the payment-methods module.
 *
 * @remarks
 * The repository is the only place in the module that issues SQL.
 * Reads always go through {@link JOIN_QUERY} so the joined display
 * fields (`billing_profile_user_id`, `user_company_id`) are present on
 * every row — these power the multi-branch tenant-scope filter in the
 * service without a follow-up query.
 *
 * Soft-delete: every read path filters out rows where
 * `payment_method_deleted_at IS NOT NULL`. The lookup helper
 * {@link findByStripeId} is the **only** read that returns soft-deleted
 * rows, so the webhook handlers in {@link ../webhooks} can update the
 * record after a successful detach.
 *
 * The constructor accepts a `Pool | PoolClient` so the repository can
 * be reused inside a transactional client (currently used by the
 * Stripe webhook router in {@link ../webhooks}).
 *
 * @packageDocumentation
 */

import type { Pool, PoolClient } from 'pg';
import { BaseRepository } from '../../database/base.repository.js';
import type { PaymentMethod, UpdatePaymentMethod } from './payment-methods.types.js';

/**
 * Shared SELECT used by every read path.
 *
 * @remarks
 * - `JOIN billing_profiles` is inner because every PM must point at a profile.
 * - `JOIN users` is inner because every billing profile points at a user.
 *   `users.user_company_id` may itself be `NULL` (super_admin) but the
 *   join row still exists.
 */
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

/**
 * CRUD repository for the `payment_methods` table.
 */
export class PaymentMethodsRepository extends BaseRepository {
    /**
     * @param pool - Either a request-scoped pool or a transactional client.
     *               Reused by the Stripe webhook router so a single
     *               transaction can cover multiple table writes.
     */
    constructor(pool: Pool | PoolClient) {
        super(pool);
    }

    /**
     * Fetch every active payment method, ordered by primary key.
     */
    async findAll(): Promise<PaymentMethod[]> {
        const result = await this.query<PaymentMethod>(
            `${JOIN_QUERY} WHERE pm.payment_method_deleted_at IS NULL ORDER BY pm.payment_method_id`
        );
        return result.rows;
    }

    /**
     * Fetch every active PM belonging to a single tenant.
     */
    async findByCompanyId(companyId: number): Promise<PaymentMethod[]> {
        const result = await this.query<PaymentMethod>(
            `${JOIN_QUERY} WHERE u.user_company_id = $1 AND pm.payment_method_deleted_at IS NULL ORDER BY pm.payment_method_id`,
            [companyId]
        );
        return result.rows;
    }

    /**
     * Fetch every active PM belonging to a single user (driver-self read).
     */
    async findByUserId(userId: string): Promise<PaymentMethod[]> {
        const result = await this.query<PaymentMethod>(
            `${JOIN_QUERY} WHERE bp.billing_profile_user_id = $1 AND pm.payment_method_deleted_at IS NULL ORDER BY pm.payment_method_id`,
            [userId]
        );
        return result.rows;
    }

    /**
     * Look up a single active PM by primary key.
     */
    async findById(id: number): Promise<PaymentMethod | null> {
        const result = await this.query<PaymentMethod>(
            `${JOIN_QUERY} WHERE pm.payment_method_id = $1 AND pm.payment_method_deleted_at IS NULL`,
            [id]
        );
        return result.rows[0] ?? null;
    }

    /**
     * Look up a PM by its Stripe id, **including soft-deleted rows**.
     *
     * @remarks
     * Used by the webhook handlers so they can update a record that
     * was soft-deleted locally before Stripe's confirmation arrived.
     */
    async findByStripeId(stripePmId: string): Promise<PaymentMethod | null> {
        const result = await this.query<PaymentMethod>(
            `${JOIN_QUERY} WHERE pm.payment_method_stripe_pm_id = $1`,
            [stripePmId]
        );
        return result.rows[0] ?? null;
    }

    /**
     * Insert a new PM row.
     *
     * @returns The freshly inserted row, refetched through {@link JOIN_QUERY}.
     *
     * @remarks
     * A duplicate Stripe id (or fingerprint) raises Postgres unique
     * violation `23505`; the service translates it via {@link mapDbError}.
     */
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

    /**
     * Apply a partial update to a PM row.
     *
     * @remarks
     * The only mutable column is `payment_method_is_default`.
     * `updated_at` is always refreshed to `NOW()`. Index-based parameter
     * binding keeps the dynamic SET clause safe from SQL injection.
     */
    async update(id: number, fields: UpdatePaymentMethod): Promise<PaymentMethod | null> {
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

    /**
     * Clear the default flag on every active PM in a profile.
     *
     * @remarks
     * Called before marking a PM as default so the single-default
     * invariant is preserved without a unique constraint.
     */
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

    /**
     * Soft-delete a PM by id.
     *
     * @returns `true` when a row was newly soft-deleted.
     *
     * @remarks
     * Idempotent against a previous soft-delete: the `WHERE
     * payment_method_deleted_at IS NULL` clause means a second call
     * matches zero rows and returns `false`.
     */
    async softDelete(id: number): Promise<boolean> {
        const result = await this.query(
            `UPDATE payment_methods
             SET payment_method_deleted_at = NOW(), payment_method_is_default = FALSE, updated_at = NOW()
             WHERE payment_method_id = $1 AND payment_method_deleted_at IS NULL`,
            [id]
        );
        return (result.rowCount ?? 0) > 0;
    }

    /**
     * Soft-delete a PM by Stripe id.
     *
     * @remarks
     * Called by the `payment_method.detached` webhook handler so a
     * detach initiated outside the API still ends up soft-deleted
     * locally.
     */
    async softDeleteByStripeId(stripePmId: string): Promise<void> {
        await this.query(
            `UPDATE payment_methods
             SET payment_method_deleted_at = NOW(), payment_method_is_default = FALSE, updated_at = NOW()
             WHERE payment_method_stripe_pm_id = $1 AND payment_method_deleted_at IS NULL`,
            [stripePmId]
        );
    }
}
