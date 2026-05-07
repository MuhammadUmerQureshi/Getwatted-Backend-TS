/**
 * Service layer for the payments module.
 *
 * @remarks
 * Owns the business logic for the payment resource: tenant scoping,
 * the deterministic idempotency-key strategy that prevents
 * double-charges on retry, the placeholder-row + Stripe-confirm flow,
 * and translating Postgres error codes into the project's domain
 * error hierarchy via {@link mapDbError}.
 *
 * The charge flow:
 *
 * 1. Resolve the company (super_admin override or JWT).
 * 2. Mint a deterministic idempotency key. For session charges it is
 *    `session:<id>` so retries collide; for manual charges it includes
 *    a timestamp so retries do not.
 * 3. Short-circuit if a row with this idempotency key (or session id)
 *    already exists.
 * 4. Resolve the driver's billing profile and verify the supplied
 *    payment method belongs to the same Keycloak user.
 * 5. Insert a placeholder row with status `requires_confirmation` so
 *    the row exists if the API crashes mid-charge.
 * 6. Call `stripe.paymentIntents.create` with `confirm: true,
 *    off_session: true`. Whatever Stripe returns (success or typed
 *    error) is recorded into the row.
 *
 * @packageDocumentation
 */

import type { Pool } from 'pg';
import { PaymentsRepository } from './payments.repository.js';
import { PaymentMethodsRepository } from '../payment-methods/payment-methods.repository.js';
import { BillingProfilesRepository } from '../billing-profiles/billing-profiles.repository.js';
import type { Payment, CreatePayment, UpdatePayment } from './payments.types.js';
import type { JwtPayload } from '../../types/jwt.types.js';
import { NotFoundError, ConflictError, ForbiddenError, BadRequestError } from '../../errors/http-errors.js';
import { mapDbError, isPgError } from '../../errors/db-error-mapper.js';
import { createLogger } from '../../logger/index.js';
import { stripe } from '../../lib/stripe.js';
import type Stripe from 'stripe';

/**
 * Module-scoped logger.
 */
const log = createLogger('payments.service');

/**
 * Business logic for the payment resource.
 */
export class PaymentsService {
    private readonly repo: PaymentsRepository;
    private readonly pmRepo: PaymentMethodsRepository;
    private readonly profileRepo: BillingProfilesRepository;

    /**
     * @param pool - Request-scoped Postgres pool, normally `request.server.db`.
     */
    constructor(pool: Pool) {
        this.repo = new PaymentsRepository(pool);
        this.pmRepo = new PaymentMethodsRepository(pool);
        this.profileRepo = new BillingProfilesRepository(pool);
    }

    /**
     * List payments visible to the caller.
     *
     * @returns A role-filtered list: every payment for super_admin; the
     *          caller's own payments for drivers; the tenant's payments
     *          for everyone else.
     *
     * @throws {@link ForbiddenError} When a non-super-admin, non-driver
     *         caller has no `company_id` claim.
     */
    async getAll(caller: JwtPayload): Promise<Payment[]> {
        if (caller.user_role === 'super_admin') return this.repo.findAll();
        if (caller.user_role === 'driver') return this.repo.findByDriverSub(caller.sub);
        if (caller.company_id === undefined) throw new ForbiddenError('No company assigned');
        return this.repo.findByCompanyId(caller.company_id);
    }

    /**
     * Look up a single payment by id.
     *
     * @throws {@link NotFoundError} When the row does not exist.
     * @throws {@link ForbiddenError} When the caller cannot access the
     *         target row.
     */
    async getById(id: number, caller: JwtPayload): Promise<Payment> {
        const payment = await this.repo.findById(id);
        if (!payment) throw new NotFoundError(`Payment ${id} not found`);
        this.enforceScope(payment, caller);
        return payment;
    }

    /**
     * Charge a saved payment method.
     *
     * @returns The payment row reflecting the Stripe outcome — either
     *          `succeeded`, `failed`, or one of the intermediate
     *          statuses (`requires_action` for 3DS, `processing` for
     *          async methods).
     *
     * @remarks
     * The flow is documented at the top of this file. The
     * placeholder-row pattern means a Stripe failure still leaves an
     * inspectable row in Postgres carrying the failure code/message.
     *
     * **Idempotency**: a unique-violation race against the same
     * idempotency key is resolved by re-fetching the row that won. If
     * the recovery fetch itself comes back empty, the error is
     * surfaced via {@link mapDbError} as a 409.
     *
     * @throws {@link BadRequestError} When super_admin omits
     *         `payment_company_id`.
     * @throws {@link NotFoundError} When the driver, billing profile,
     *         or payment method cannot be resolved (or when an FK
     *         violation surfaces inside the placeholder insert).
     * @throws {@link ConflictError} When the session has already been
     *         charged once, or when an idempotency-key race could not
     *         be resolved.
     * @throws {@link ForbiddenError} When the supplied payment method
     *         does not belong to the driver being charged.
     */
    async create(body: CreatePayment, caller: JwtPayload): Promise<Payment> {
        let companyId: number;
        if (caller.user_role === 'super_admin') {
            if (body.payment_company_id == null) throw new BadRequestError('payment_company_id is required for super_admin');
            companyId = body.payment_company_id;
        } else {
            companyId = caller.company_id!;
        }

        const idempotencyKey = body.payment_session_id != null
            ? `session:${body.payment_session_id}`
            : `manual:${body.payment_driver_id}:${body.payment_charger_id}:${Date.now()}`;

        const existingByKey = await this.repo.findByIdempotencyKey(idempotencyKey);
        if (existingByKey) return existingByKey;

        if (body.payment_session_id != null) {
            const existingBySession = await this.repo.findBySessionId(body.payment_session_id);
            if (existingBySession) throw new ConflictError(`Session ${body.payment_session_id} has already been charged`);
        }

        const driverUserId = await this.repo.findDriverUserId(body.payment_driver_id);
        if (!driverUserId) throw new NotFoundError(`Driver ${body.payment_driver_id} not found`);

        const profile = await this.profileRepo.findByUserId(driverUserId);
        if (!profile) throw new NotFoundError('Driver does not have a billing profile on file');

        const pm = await this.pmRepo.findById(body.payment_method_id);
        if (!pm) throw new NotFoundError('Payment method not found');
        if (pm.billing_profile_user_id !== driverUserId) throw new ForbiddenError('Payment method does not belong to this driver');

        const amountMinor = BigInt(Math.round(body.payment_amount * 100));
        const currency = (body.payment_currency ?? 'usd').toLowerCase();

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
            if (isPgError(err) && err.code === '23505') {
                const raced = await this.repo.findByIdempotencyKey(idempotencyKey);
                if (raced) return raced;
            }
            log.error({ err }, 'Failed to insert payment placeholder row');
            mapDbError(err, {
                resource: 'Payment',
                conflict: { unique: 'A payment with this idempotency key already exists' },
                notFound: { foreignKey: 'Referenced driver, charger, site, profile, or method not found' },
            });
        }

        let updateFields: UpdatePayment;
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

        const updated = await this.repo.update(paymentId, updateFields);
        return updated ?? (await this.repo.findById(paymentId))!;
    }

    /**
     * Apply a partial update to an existing payment row.
     *
     * @returns The updated row, or — when `body` has no fields — the
     *          existing row unchanged.
     *
     * @remarks
     * Most lifecycle transitions are owned by the Stripe webhook
     * handler, not this endpoint. Manual updates here are mainly for
     * support-driven corrections (e.g. attaching a receipt URL by
     * hand).
     *
     * @throws {@link NotFoundError} When the row does not exist.
     * @throws {@link ForbiddenError} When the caller cannot mutate the
     *         target row.
     */
    async update(id: number, body: UpdatePayment, caller: JwtPayload): Promise<Payment> {
        const existing = await this.repo.findById(id);
        if (!existing) throw new NotFoundError(`Payment ${id} not found`);
        this.enforceScope(existing, caller);

        if (Object.keys(body).length === 0) return existing;

        const updated = await this.repo.update(id, body);
        if (!updated) throw new NotFoundError(`Payment ${id} not found`);
        return updated;
    }

    /**
     * Delete a payment row.
     *
     * @throws {@link NotFoundError} When no row matched the supplied id.
     * @throws {@link ForbiddenError} When the caller cannot mutate the
     *         target row.
     */
    async delete(id: number, caller: JwtPayload): Promise<void> {
        const existing = await this.repo.findById(id);
        if (!existing) throw new NotFoundError(`Payment ${id} not found`);
        this.enforceScope(existing, caller);

        const deleted = await this.repo.delete(id);
        if (!deleted) throw new NotFoundError(`Payment ${id} not found`);
    }

    /**
     * Tenant-scope + driver-self-access guard.
     *
     * @remarks
     * `super_admin` is exempt. Drivers may only act on payments whose
     * joined `driver_user_id` matches their `caller.sub`. Tenant admins
     * are restricted to payments whose `payment_company_id` matches
     * their JWT `company_id`.
     */
    private enforceScope(target: Payment, caller: JwtPayload): void {
        if (caller.user_role === 'super_admin') return;
        if (caller.user_role === 'driver') {
            if (target.driver_user_id !== caller.sub) throw new ForbiddenError('Access denied to this payment');
            return;
        }
        if (target.payment_company_id !== caller.company_id) throw new ForbiddenError('Access denied to this payment');
    }
}
