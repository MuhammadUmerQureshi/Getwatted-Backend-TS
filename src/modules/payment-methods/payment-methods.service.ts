/**
 * Service layer for the payment-methods module.
 *
 * @remarks
 * Owns business logic for the saved Stripe PaymentMethod resource:
 * tenant scoping (with the driver-self-access wrinkle), the
 * default-flag exclusivity invariant ("clear other defaults" before
 * marking a PM as default), the Stripe attach/detach side-effects, and
 * translating Postgres error codes into the project's domain error
 * hierarchy via {@link mapDbError}.
 *
 * Stripe is the source of truth for the underlying PaymentMethod
 * object. The Postgres row is a local replica used for fast reads and
 * tenant-scope queries; mutations to the replica are coordinated with
 * Stripe so the two stay in sync.
 *
 * **Soft-delete semantics**: `delete` sets `payment_method_deleted_at`
 * locally first, then attempts the Stripe detach. If the Stripe call
 * fails, the local row stays soft-deleted and the failure is logged —
 * the row will not resurrect, and the Stripe webhook
 * (`payment_method.detached`) is a safe no-op when it eventually
 * arrives.
 *
 * @packageDocumentation
 */

import type { Pool } from 'pg';
import { PaymentMethodsRepository } from './payment-methods.repository.js';
import { getOrCreateBillingProfile } from '../billing-profiles/billing-profiles.service.js';
import { BillingProfilesRepository } from '../billing-profiles/billing-profiles.repository.js';
import type { PaymentMethod, CreatePaymentMethod, UpdatePaymentMethod } from './payment-methods.types.js';
import type { JwtPayload } from '../../types/jwt.types.js';
import { NotFoundError, ForbiddenError, BadRequestError } from '../../errors/http-errors.js';
import { mapDbError } from '../../errors/db-error-mapper.js';
import { createLogger } from '../../logger/index.js';
import { stripe } from '../../lib/stripe.js';

/**
 * Module-scoped logger.
 */
const log = createLogger('payment-methods.service');

/**
 * Business logic for the payment-method resource.
 */
export class PaymentMethodsService {
    private readonly repo: PaymentMethodsRepository;
    private readonly profileRepo: BillingProfilesRepository;

    /**
     * @param pool - Request-scoped Postgres pool, normally `request.server.db`.
     */
    constructor(pool: Pool) {
        this.repo = new PaymentMethodsRepository(pool);
        this.profileRepo = new BillingProfilesRepository(pool);
    }

    /**
     * List payment methods visible to the caller.
     *
     * @returns A role-filtered list: every active PM for super_admin;
     *          the caller's own PMs for drivers; the tenant's PMs for
     *          everyone else. Soft-deleted rows are excluded by the
     *          repository.
     *
     * @throws {@link ForbiddenError} When a non-super-admin, non-driver
     *         caller has no `company_id` claim.
     */
    async getAll(caller: JwtPayload): Promise<PaymentMethod[]> {
        if (caller.user_role === 'super_admin') return this.repo.findAll();
        if (caller.user_role === 'driver') return this.repo.findByUserId(caller.sub);
        if (caller.company_id === undefined) throw new ForbiddenError('No company assigned');
        return this.repo.findByCompanyId(caller.company_id);
    }

    /**
     * Look up a single payment method by id.
     *
     * @throws {@link NotFoundError} When the row does not exist or has
     *         been soft-deleted.
     * @throws {@link ForbiddenError} When the caller cannot access the
     *         target row (cross-tenant, or driver touching someone
     *         else's PM).
     */
    async getById(id: number, caller: JwtPayload): Promise<PaymentMethod> {
        const pm = await this.repo.findById(id);
        if (!pm) throw new NotFoundError(`Payment method ${id} not found`);
        this.enforceScope(pm, caller);
        return pm;
    }

    /**
     * Attach a new payment method to a billing profile.
     *
     * @param body - Validated {@link CreatePaymentMethod} payload.
     * @param caller - Decoded JWT of the authenticated user.
     * @param pool - Request-scoped Postgres pool, forwarded to
     *               {@link getOrCreateBillingProfile} so it can run its
     *               own queries.
     * @returns The freshly inserted local row, refetched with joins.
     *
     * @remarks
     * Order of operations:
     * 1. Resolve the billing profile — for super_admin, look up the
     *    explicit `payment_method_profile_id`; for everyone else, find
     *    or create the caller's own profile.
     * 2. Attach the Stripe PaymentMethod to the Customer via
     *    `stripe.paymentMethods.attach`. Stripe failures surface as 400.
     * 3. If the caller asked to mark this PM as default, clear any
     *    existing default on the profile first (single-default invariant).
     * 4. Insert the local row. A unique-violation here means this Stripe
     *    PM (or its fingerprint) is already saved; surfaced as 409.
     *
     * @throws {@link BadRequestError} When super_admin omits
     *         `payment_method_profile_id`, or when Stripe rejects the attach.
     * @throws {@link NotFoundError} When the supplied profile id does not exist.
     * @throws {@link ConflictError} When the PM is already saved (translated
     *         via `conflict.unique`).
     */
    async create(body: CreatePaymentMethod, caller: JwtPayload, pool: Pool): Promise<PaymentMethod> {
        let profileId: number;
        let stripeCusId: string;

        if (caller.user_role === 'super_admin') {
            if (body.payment_method_profile_id == null) {
                throw new BadRequestError('payment_method_profile_id is required for super_admin');
            }
            const profile = await this.profileRepo.findById(body.payment_method_profile_id);
            if (!profile) throw new NotFoundError('Billing profile not found');
            profileId = profile.billing_profile_id;
            stripeCusId = profile.billing_profile_stripe_cus_id;
        } else {
            const profile = await getOrCreateBillingProfile(caller.sub, caller.email, pool);
            profileId = profile.billing_profile_id;
            stripeCusId = profile.billing_profile_stripe_cus_id;
        }

        let pm: Awaited<ReturnType<typeof stripe.paymentMethods.attach>>;
        try {
            pm = await stripe.paymentMethods.attach(body.payment_method_stripe_pm_id, { customer: stripeCusId });
        } catch (err: unknown) {
            log.error({ err }, 'stripe.paymentMethods.attach failed');
            const stripeErr = err as { message?: string };
            throw new BadRequestError(stripeErr.message ?? 'Failed to attach payment method');
        }

        const card = pm.card;
        const brand = card?.brand ?? null;
        const last4 = card?.last4 ?? null;
        const expMonth = card?.exp_month ?? null;
        const expYear = card?.exp_year ?? null;
        const fingerprint = card?.fingerprint ?? null;
        const isDefault = body.payment_method_is_default ?? false;

        if (isDefault) {
            await this.repo.clearDefaults(profileId);
        }

        try {
            return await this.repo.create(profileId, pm.id, pm.type, brand, last4, expMonth, expYear, fingerprint, isDefault);
        } catch (err: unknown) {
            log.error({ err }, 'Failed to insert payment_methods row');
            mapDbError(err, {
                resource: 'Payment method',
                conflict: { unique: 'This payment method is already saved, or this card is already on file' },
            });
        }
    }

    /**
     * Apply a partial update to an existing payment method.
     *
     * @returns The updated row, or — when `body` has no fields — the
     *          existing row unchanged.
     *
     * @remarks
     * The only mutable field is `payment_method_is_default`. When set
     * to `true`, the service first clears any existing default on the
     * profile so the single-default invariant is preserved.
     *
     * @throws {@link NotFoundError} When the row does not exist or is
     *         soft-deleted.
     * @throws {@link ForbiddenError} When the caller cannot mutate the
     *         target row.
     */
    async update(id: number, body: UpdatePaymentMethod, caller: JwtPayload): Promise<PaymentMethod> {
        const existing = await this.repo.findById(id);
        if (!existing) throw new NotFoundError(`Payment method ${id} not found`);
        this.enforceScope(existing, caller);

        if (body.payment_method_is_default === true) {
            await this.repo.clearDefaults(existing.payment_method_profile_id);
        }

        if (Object.keys(body).length === 0) return existing;

        const updated = await this.repo.update(id, body);
        if (!updated) throw new NotFoundError(`Payment method ${id} not found`);
        return updated;
    }

    /**
     * Soft-delete a payment method and detach it from Stripe.
     *
     * @remarks
     * The local soft-delete is committed first so that even if the
     * Stripe detach fails, the row is hidden from every read path. The
     * Stripe call failure is logged at WARN — the row will not
     * resurrect, and the eventual `payment_method.detached` webhook
     * is a safe no-op against an already-soft-deleted row.
     *
     * @throws {@link NotFoundError} When no row matched the id.
     * @throws {@link ForbiddenError} When the caller cannot mutate the
     *         target row.
     */
    async delete(id: number, caller: JwtPayload): Promise<void> {
        const existing = await this.repo.findById(id);
        if (!existing) throw new NotFoundError(`Payment method ${id} not found`);
        this.enforceScope(existing, caller);

        const deleted = await this.repo.softDelete(id);
        if (!deleted) throw new NotFoundError(`Payment method ${id} not found`);

        try {
            await stripe.paymentMethods.detach(existing.payment_method_stripe_pm_id);
        } catch (err: unknown) {
            log.warn({ err, pmId: existing.payment_method_stripe_pm_id }, 'stripe.paymentMethods.detach failed after local soft-delete');
        }
    }

    /**
     * Tenant-scope + driver-self-access guard.
     *
     * @remarks
     * `super_admin` is exempt. Drivers may only act on PMs whose
     * `billing_profile_user_id` matches their own `caller.sub`. Tenant
     * admins are restricted to PMs whose joined `user_company_id`
     * matches their JWT `company_id`.
     */
    private enforceScope(target: PaymentMethod, caller: JwtPayload): void {
        if (caller.user_role === 'super_admin') return;
        if (caller.user_role === 'driver') {
            if (target.billing_profile_user_id !== caller.sub) throw new ForbiddenError('Access denied to this payment method');
            return;
        }
        if (target.user_company_id !== caller.company_id) throw new ForbiddenError('Access denied to this payment method');
    }
}
