import type { Pool, PoolClient } from 'pg';
import { BaseRepository } from '../../database/base.repository.js';
import type { Payment, UpdatePaymentBody } from './payments.types.js';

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

export class PaymentsRepository extends BaseRepository {
    constructor(pool: Pool | PoolClient) {
        super(pool);
    }

    async findAll(): Promise<Payment[]> {
        const result = await this.query<Payment>(`${JOIN_QUERY} ORDER BY p.payment_id DESC`);
        return result.rows;
    }

    async findByCompanyId(companyId: number): Promise<Payment[]> {
        const result = await this.query<Payment>(
            `${JOIN_QUERY} WHERE p.payment_company_id = $1 ORDER BY p.payment_id DESC`,
            [companyId]
        );
        return result.rows;
    }

    async findByDriverSub(sub: string): Promise<Payment[]> {
        const result = await this.query<Payment>(
            `${JOIN_QUERY} WHERE d.driver_user_id = $1 ORDER BY p.payment_id DESC`,
            [sub]
        );
        return result.rows;
    }

    async findById(id: number): Promise<Payment | null> {
        const result = await this.query<Payment>(
            `${JOIN_QUERY} WHERE p.payment_id = $1`,
            [id]
        );
        return result.rows[0] ?? null;
    }

    async findBySessionId(sessionId: number): Promise<Payment | null> {
        const result = await this.query<Payment>(
            `${JOIN_QUERY} WHERE p.payment_session_id = $1`,
            [sessionId]
        );
        return result.rows[0] ?? null;
    }

    async findByIdempotencyKey(key: string): Promise<Payment | null> {
        const result = await this.query<Payment>(
            `${JOIN_QUERY} WHERE p.payment_idempotency_key = $1`,
            [key]
        );
        return result.rows[0] ?? null;
    }

    /** Insert a placeholder row before calling Stripe; returns the new payment_id. */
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

    async update(id: number, fields: UpdatePaymentBody): Promise<Payment | null> {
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

    async updateByIntentId(intentId: string, fields: UpdatePaymentBody): Promise<void> {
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

    async delete(id: number): Promise<boolean> {
        const result = await this.query('DELETE FROM payments WHERE payment_id = $1', [id]);
        return (result.rowCount ?? 0) > 0;
    }
}
