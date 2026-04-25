import type { Pool } from 'pg';
import { PaymentsRepository } from './payments.repository.js';
import { PaymentMethodsRepository } from '../payment-methods/payment-methods.repository.js';
import { BillingProfilesRepository } from '../billing-profiles/billing-profiles.repository.js';
import type { Payment, CreatePaymentBody, UpdatePaymentBody } from './payments.types.js';
import type { JwtPayload } from '../../types/jwt.types.js';
import { NotFoundError, ConflictError, ForbiddenError, BadRequestError } from '../../errors/http-errors.js';
import { createLogger } from '../../logger/index.js';
import { stripe } from '../../lib/stripe.js';
import type Stripe from 'stripe';

const log = createLogger('payments.service');

export class PaymentsService {
    private readonly repo: PaymentsRepository;
    private readonly pmRepo: PaymentMethodsRepository;
    private readonly profileRepo: BillingProfilesRepository;

    constructor(pool: Pool) {
        this.repo = new PaymentsRepository(pool);
        this.pmRepo = new PaymentMethodsRepository(pool);
        this.profileRepo = new BillingProfilesRepository(pool);
    }

    async getAll(caller: JwtPayload): Promise<Payment[]> {
        if (caller.user_role === 'super_admin') return this.repo.findAll();
        if (caller.user_role === 'driver') return this.repo.findByDriverSub(caller.sub);
        if (caller.company_id === undefined) throw new ForbiddenError('No company assigned');
        return this.repo.findByCompanyId(caller.company_id);
    }

    async getById(id: number, caller: JwtPayload): Promise<Payment> {
        const payment = await this.repo.findById(id);
        if (!payment) throw new NotFoundError(`Payment ${id} not found`);
        this.enforceScope(payment, caller);
        return payment;
    }

    async create(body: CreatePaymentBody, caller: JwtPayload): Promise<Payment> {
        // ── 1. Resolve company ────────────────────────────────────────────────
        let companyId: number;
        if (caller.user_role === 'super_admin') {
            if (body.payment_company_id == null) throw new BadRequestError('payment_company_id is required for super_admin');
            companyId = body.payment_company_id;
        } else {
            companyId = caller.company_id!;
        }

        // ── 2. Deterministic idempotency key (prevents double-charges on retry) ─
        const idempotencyKey = body.payment_session_id != null
            ? `session:${body.payment_session_id}`
            : `manual:${body.payment_driver_id}:${body.payment_charger_id}:${Date.now()}`;

        // ── 3. Short-circuit if this session was already charged ──────────────
        const existingByKey = await this.repo.findByIdempotencyKey(idempotencyKey);
        if (existingByKey) return existingByKey;

        if (body.payment_session_id != null) {
            const existingBySession = await this.repo.findBySessionId(body.payment_session_id);
            if (existingBySession) throw new ConflictError(`Session ${body.payment_session_id} has already been charged`);
        }

        // ── 4. Resolve billing profile and payment method ─────────────────────
        const driverUserId = await this.resolveDriverUserId(body.payment_driver_id);
        const profile = await this.profileRepo.findByUserId(driverUserId);
        if (!profile) throw new NotFoundError('Driver does not have a billing profile on file');

        const pm = await this.pmRepo.findById(body.payment_method_id);
        if (!pm) throw new NotFoundError('Payment method not found');
        if (pm.billing_profile_user_id !== driverUserId) throw new ForbiddenError('Payment method does not belong to this driver');

        // ── 5. Convert to minor units (cents) ─────────────────────────────────
        const amountMinor = BigInt(Math.round(body.payment_amount * 100));
        const currency = (body.payment_currency ?? 'usd').toLowerCase();

        // ── 6. Insert placeholder row ─────────────────────────────────────────
        let paymentId: number;
        try {
            paymentId = await this.repo.insertPlaceholder(
                body.payment_driver_id,
                companyId,
                body.payment_site_id,
                body.payment_charger_id,
                body.payment_session_id ?? null,
                profile.billing_profile_id,
                pm.payment_method_id,
                amountMinor,
                currency,
                idempotencyKey
            );
        } catch (err: unknown) {
            if (isUniqueViolation(err)) {
                // Race: another process inserted the same idempotency key
                const raced = await this.repo.findByIdempotencyKey(idempotencyKey);
                if (raced) return raced;
            }
            throw err;
        }

        // ── 7. Confirm with Stripe (off-session) ──────────────────────────────
        let updateFields: UpdatePaymentBody;
        try {
            const intent = await stripe.paymentIntents.create(
                {
                    amount: Number(amountMinor),
                    currency,
                    customer: profile.billing_profile_stripe_cus_id,
                    payment_method: pm.payment_method_stripe_pm_id,
                    confirm: true,
                    off_session: true,
                    receipt_email: caller.email ?? undefined,
                    metadata: { payment_id: String(paymentId), session_id: String(body.payment_session_id ?? '') },
                },
                { idempotencyKey }
            );

            const chargeId = typeof intent.latest_charge === 'string'
                ? intent.latest_charge
                : (intent.latest_charge as Stripe.Charge | null)?.id ?? null;

            const receiptUrl = typeof intent.latest_charge === 'object' && intent.latest_charge !== null
                ? (intent.latest_charge as Stripe.Charge).receipt_url ?? null
                : null;

            updateFields = {
                payment_status: intent.status as Payment['payment_status'],
                payment_stripe_intent_id: intent.id,
                payment_stripe_charge_id: chargeId ?? undefined,
                payment_receipt_url: receiptUrl ?? undefined,
                payment_charged_at: intent.status === 'succeeded' ? new Date().toISOString() : undefined,
                payment_next_action_type: intent.next_action?.type ?? undefined,
            };
        } catch (err: unknown) {
            const stripeErr = err as {
                type?: string;
                code?: string;
                message?: string;
                payment_intent?: { id?: string; status?: string; next_action?: { type?: string } };
            };
            log.error({ err, paymentId }, 'stripe.paymentIntents.create failed');

            const nextActionType = stripeErr.payment_intent?.next_action?.type;
            updateFields = {
                payment_status: (stripeErr.payment_intent?.status as Payment['payment_status']) ?? 'failed',
                payment_stripe_intent_id: stripeErr.payment_intent?.id ?? undefined,
                payment_failure_code: stripeErr.code ?? undefined,
                payment_failure_message: stripeErr.message ?? undefined,
                payment_next_action_type: nextActionType,
            };
        }

        // ── 8. Update placeholder with Stripe result ──────────────────────────
        const updated = await this.repo.update(paymentId, updateFields);
        return updated ?? (await this.repo.findById(paymentId))!;
    }

    async update(id: number, body: UpdatePaymentBody, caller: JwtPayload): Promise<Payment> {
        const existing = await this.repo.findById(id);
        if (!existing) throw new NotFoundError(`Payment ${id} not found`);
        this.enforceScope(existing, caller);

        if (Object.keys(body).length === 0) return existing;

        const updated = await this.repo.update(id, body);
        if (!updated) throw new NotFoundError(`Payment ${id} not found`);
        return updated;
    }

    async delete(id: number, caller: JwtPayload): Promise<void> {
        const existing = await this.repo.findById(id);
        if (!existing) throw new NotFoundError(`Payment ${id} not found`);
        this.enforceScope(existing, caller);

        const deleted = await this.repo.delete(id);
        if (!deleted) throw new NotFoundError(`Payment ${id} not found`);
    }

    private enforceScope(target: Payment, caller: JwtPayload): void {
        if (caller.user_role === 'super_admin') return;
        if (caller.user_role === 'driver') {
            if (target.driver_user_id !== caller.sub) throw new ForbiddenError('Access denied to this payment');
            return;
        }
        if (target.payment_company_id !== caller.company_id) throw new ForbiddenError('Access denied to this payment');
    }

    private async resolveDriverUserId(driverId: number): Promise<string> {
        const result = await this.repo['query']<{ driver_user_id: string }>(
            'SELECT driver_user_id FROM drivers WHERE driver_id = $1',
            [driverId]
        );
        if (!result.rows[0]) throw new NotFoundError(`Driver ${driverId} not found`);
        return result.rows[0].driver_user_id;
    }
}

function isUniqueViolation(err: unknown): boolean {
    return typeof err === 'object' && err !== null && (err as { code?: string }).code === '23505';
}
