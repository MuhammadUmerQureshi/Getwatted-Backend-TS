/**
 * Database access layer for the payments module.
 *
 * @remarks
 * The repository is the only place in the module that issues SQL.
 * Reads always go through {@link JOIN_QUERY} so the joined display
 * fields (`company_name`, `site_name`, `driver_user_id`) are present on
 * every row.
 *
 * The constructor accepts a `Pool | PoolClient` so the repository can
 * be reused inside a transactional client (currently used by the
 * Stripe webhook router in {@link ../webhooks}).
 *
 * Mutations are split into two surfaces:
 *
 * - {@link insertPlaceholder} — inserts a row in `requires_confirmation`
 *   state **before** the Stripe call so the row exists if the API
 *   crashes mid-charge.
 * - {@link update} / {@link updateByIntentId} — apply Stripe's verdict
 *   afterwards. The `ByIntentId` variant is used by the webhook handler
 *   when it doesn't know the local primary key.
 *
 * @packageDocumentation
 */

import type { Pool, PoolClient } from 'pg';
import { BaseRepository } from '../../database/base.repository.js';
import type { Payment, UpdatePayment } from './payments.types.js';

/**
 * Shared SELECT used by every read path.
 *
 * @remarks
 * - `JOIN companies` and `JOIN sites` are inner because the columns
 *   are `NOT NULL` on `payments`.
 * - `LEFT JOIN drivers` because `payment_driver_id` is nullable
 *   (the row may represent a non-driver charge).
 */
const JOIN_QUERY = `
    SELECT
        p.payment_id,
        p.payment_driver_id,
        p.payment_company_id,
        p.payment_site_id,
        p.payment_charger_id,
        p.payment_session_id,
        p.payment_profile_id,
        p.payment_method_id,
        p.payment_amount_minor,
        p.payment_currency,
        p.payment_status,
        p.payment_stripe_intent_id,
        p.payment_stripe_charge_id,
        p.payment_idempotency_key,
        p.payment_failure_code,
        p.payment_failure_message,
        p.payment_next_action_type,
        p.payment_receipt_url,
        p.payment_charged_at,
        p.created_at,
        p.updated_at,
        c.company_name,
        s.site_name,
        d.driver_user_id
    FROM payments p
    JOIN companies c ON c.company_id = p.payment_company_id
    JOIN sites s ON s.site_id = p.payment_site_id
    LEFT JOIN drivers d ON d.driver_id = p.payment_driver_id
`;

/**
 * CRUD repository for the `payments` table.
 */
export class PaymentsRepository extends BaseRepository {
    /**
     * @param pool - Either a request-scoped pool or a transactional client.
     *               Reused by the Stripe webhook router so a single
     *               transaction can cover multiple table writes.
     */
    constructor(pool: Pool | PoolClient) {
        super(pool);
    }

    /**
     * Fetch every payment, newest first.
     */
    async findAll(): Promise<Payment[]> {
        const result = await this.query<Payment>(`${JOIN_QUERY} ORDER BY p.payment_id DESC`);
        return result.rows;
    }

    /**
     * Fetch every payment belonging to a single tenant.
     */
    async findByCompanyId(companyId: number): Promise<Payment[]> {
        const result = await this.query<Payment>(
            `${JOIN_QUERY} WHERE p.payment_company_id = $1 ORDER BY p.payment_id DESC`,
            [companyId]
        );
        return result.rows;
    }

    /**
     * Fetch every payment belonging to a driver, addressed by Keycloak `sub`.
     */
    async findByDriverSub(sub: string): Promise<Payment[]> {
        const result = await this.query<Payment>(
            `${JOIN_QUERY} WHERE d.driver_user_id = $1 ORDER BY p.payment_id DESC`,
            [sub]
        );
        return result.rows;
    }

    /**
     * Look up a single payment by primary key.
     */
    async findById(id: number): Promise<Payment | null> {
        const result = await this.query<Payment>(
            `${JOIN_QUERY} WHERE p.payment_id = $1`,
            [id]
        );
        return result.rows[0] ?? null;
    }

    /**
     * Look up the payment associated with a charging session, if any.
     *
     * @remarks
     * Used to short-circuit `POST /payments` when a session has already
     * been charged once.
     */
    async findBySessionId(sessionId: number): Promise<Payment | null> {
        const result = await this.query<Payment>(
            `${JOIN_QUERY} WHERE p.payment_session_id = $1`,
            [sessionId]
        );
        return result.rows[0] ?? null;
    }

    /**
     * Look up the payment associated with a deterministic idempotency key.
     *
     * @remarks
     * Used both as a pre-check (avoid double-charging on retry) and as
     * the recovery path when a unique-violation race is detected on
     * insert — see {@link PaymentsService.create}.
     */
    async findByIdempotencyKey(key: string): Promise<Payment | null> {
        const result = await this.query<Payment>(
            `${JOIN_QUERY} WHERE p.payment_idempotency_key = $1`,
            [key]
        );
        return result.rows[0] ?? null;
    }

    /**
     * Resolve a `driver_id` to its corresponding Keycloak user id.
     *
     * @returns The matching `driver_user_id`, or `null` if no row exists.
     *
     * @remarks
     * Used by {@link PaymentsService.create} to verify that the supplied
     * `payment_method_id` actually belongs to the driver being charged.
     */
    async findDriverUserId(driverId: number): Promise<string | null> {
        const result = await this.query<{ driver_user_id: string }>(
            'SELECT driver_user_id FROM drivers WHERE driver_id = $1',
            [driverId]
        );
        return result.rows[0]?.driver_user_id ?? null;
    }

    /**
     * Insert a placeholder row before calling Stripe.
     *
     * @returns The new `payment_id`.
     *
     * @remarks
     * The row is inserted in `requires_confirmation` state so a crash
     * between insert and Stripe call leaves an inspectable record. A
     * unique violation here means another process raced us with the
     * same idempotency key — the service handles that recovery path.
     *
     * Foreign-key violations against driver / company / site / charger
     * / session / profile / method surface as `SQLSTATE 23503`; the
     * service translates them via {@link mapDbError}.
     */
    async insertPlaceholder(
        driverId: number | null,
        companyId: number,
        siteId: number,
        chargerId: number,
        sessionId: number | null,
        profileId: number,
        methodId: number | null,
        amountMinor: bigint,
        currency: string,
        idempotencyKey: string
    ): Promise<number> {
        const result = await this.query<{ payment_id: number }>(
            `INSERT INTO payments (
                payment_driver_id, payment_company_id, payment_site_id, payment_charger_id,
                payment_session_id, payment_profile_id, payment_method_id,
                payment_amount_minor, payment_currency,
                payment_status, payment_idempotency_key
            ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
            RETURNING payment_id`,
            [
                driverId, companyId, siteId, chargerId,
                sessionId, profileId, methodId,
                amountMinor.toString(), currency,
                'requires_confirmation', idempotencyKey,
            ]
        );
        return result.rows[0].payment_id;
    }

    /**
     * Apply a partial update to a payment row, addressed by primary key.
     *
     * @remarks
     * `updated_at` is always refreshed when at least one column is
     * being written. When `fields` is empty, the row is returned
     * unchanged via a follow-up `findById`.
     */
    async update(id: number, fields: UpdatePayment): Promise<Payment | null> {
        const setClauses: string[] = [];
        const values: unknown[] = [];
        let idx = 1;

        if (fields.payment_status !== undefined)           { setClauses.push(`payment_status = $${idx++}`);           values.push(fields.payment_status); }
        if (fields.payment_stripe_intent_id !== undefined) { setClauses.push(`payment_stripe_intent_id = $${idx++}`); values.push(fields.payment_stripe_intent_id); }
        if (fields.payment_stripe_charge_id !== undefined) { setClauses.push(`payment_stripe_charge_id = $${idx++}`); values.push(fields.payment_stripe_charge_id); }
        if (fields.payment_failure_code !== undefined)     { setClauses.push(`payment_failure_code = $${idx++}`);     values.push(fields.payment_failure_code); }
        if (fields.payment_failure_message !== undefined)  { setClauses.push(`payment_failure_message = $${idx++}`);  values.push(fields.payment_failure_message); }
        if (fields.payment_next_action_type !== undefined) { setClauses.push(`payment_next_action_type = $${idx++}`); values.push(fields.payment_next_action_type); }
        if (fields.payment_receipt_url !== undefined)      { setClauses.push(`payment_receipt_url = $${idx++}`);      values.push(fields.payment_receipt_url); }
        if (fields.payment_charged_at !== undefined)       { setClauses.push(`payment_charged_at = $${idx++}`);       values.push(fields.payment_charged_at); }

        if (setClauses.length === 0) return this.findById(id);

        setClauses.push(`updated_at = NOW()`);
        values.push(id);

        await this.query(
            `UPDATE payments SET ${setClauses.join(', ')} WHERE payment_id = $${idx}`,
            values
        );
        return this.findById(id);
    }

    /**
     * Apply a partial update addressed by Stripe intent id.
     *
     * @remarks
     * Used by the Stripe webhook handler when it doesn't have the local
     * `payment_id` to hand. Status and Stripe-derived columns are the
     * only ones a webhook ever writes, so the SET clause is a strict
     * subset of {@link update}'s.
     */
    async updateByIntentId(intentId: string, fields: UpdatePayment): Promise<void> {
        const setClauses: string[] = [];
        const values: unknown[] = [];
        let idx = 1;

        if (fields.payment_status !== undefined)           { setClauses.push(`payment_status = $${idx++}`);           values.push(fields.payment_status); }
        if (fields.payment_stripe_charge_id !== undefined) { setClauses.push(`payment_stripe_charge_id = $${idx++}`); values.push(fields.payment_stripe_charge_id); }
        if (fields.payment_failure_code !== undefined)     { setClauses.push(`payment_failure_code = $${idx++}`);     values.push(fields.payment_failure_code); }
        if (fields.payment_failure_message !== undefined)  { setClauses.push(`payment_failure_message = $${idx++}`);  values.push(fields.payment_failure_message); }
        if (fields.payment_next_action_type !== undefined) { setClauses.push(`payment_next_action_type = $${idx++}`); values.push(fields.payment_next_action_type); }
        if (fields.payment_receipt_url !== undefined)      { setClauses.push(`payment_receipt_url = $${idx++}`);      values.push(fields.payment_receipt_url); }
        if (fields.payment_charged_at !== undefined)       { setClauses.push(`payment_charged_at = $${idx++}`);       values.push(fields.payment_charged_at); }

        if (setClauses.length === 0) return;

        setClauses.push(`updated_at = NOW()`);
        values.push(intentId);

        await this.query(
            `UPDATE payments SET ${setClauses.join(', ')} WHERE payment_stripe_intent_id = $${idx}`,
            values
        );
    }

    /**
     * Delete a payment row by primary key.
     */
    async delete(id: number): Promise<boolean> {
        const result = await this.query('DELETE FROM payments WHERE payment_id = $1', [id]);
        return (result.rowCount ?? 0) > 0;
    }
}
