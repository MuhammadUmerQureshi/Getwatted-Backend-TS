import type { Pool } from 'pg';
import { PaymentMethodsRepository } from './payment-methods.repository.js';
import { getOrCreateBillingProfile } from '../billing-profiles/billing-profiles.service.js';
import { BillingProfilesRepository } from '../billing-profiles/billing-profiles.repository.js';
import type { PaymentMethod, CreatePaymentMethodBody, UpdatePaymentMethodBody } from './payment-methods.types.js';
import type { JwtPayload } from '../../types/jwt.types.js';
import { NotFoundError, ConflictError, ForbiddenError, BadRequestError } from '../../errors/http-errors.js';
import { createLogger } from '../../logger/index.js';
import { stripe } from '../../lib/stripe.js';

const log = createLogger('payment-methods.service');

export class PaymentMethodsService {
    private readonly repo: PaymentMethodsRepository;
    private readonly profileRepo: BillingProfilesRepository;

    constructor(pool: Pool) {
        this.repo = new PaymentMethodsRepository(pool);
        this.profileRepo = new BillingProfilesRepository(pool);
    }

    async getAll(caller: JwtPayload): Promise<PaymentMethod[]> {
        if (caller.user_role === 'super_admin') return this.repo.findAll();
        if (caller.user_role === 'driver') return this.repo.findByUserId(caller.sub);
        if (caller.company_id === undefined) throw new ForbiddenError('No company assigned');
        return this.repo.findByCompanyId(caller.company_id);
    }

    async getById(id: number, caller: JwtPayload): Promise<PaymentMethod> {
        const pm = await this.repo.findById(id);
        if (!pm) throw new NotFoundError(`Payment method ${id} not found`);
        this.enforceScope(pm, caller);
        return pm;
    }

    async create(body: CreatePaymentMethodBody, caller: JwtPayload, pool: Pool): Promise<PaymentMethod> {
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
            // Find or create billing profile for this driver
            const profile = await getOrCreateBillingProfile(caller.sub, caller.email, pool);
            profileId = profile.billing_profile_id;
            stripeCusId = profile.billing_profile_stripe_cus_id;
        }

        // Attach the PM to the Stripe Customer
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
            if (isUniqueViolation(err)) {
                throw new ConflictError('This payment method is already saved, or this card is already on file');
            }
            log.error({ err }, 'Failed to insert payment_methods row');
            throw err;
        }
    }

    async update(id: number, body: UpdatePaymentMethodBody, caller: JwtPayload): Promise<PaymentMethod> {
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

    async delete(id: number, caller: JwtPayload): Promise<void> {
        const existing = await this.repo.findById(id);
        if (!existing) throw new NotFoundError(`Payment method ${id} not found`);
        this.enforceScope(existing, caller);

        // DB soft-delete first. If this succeeds but Stripe detach fails, the
        // payment_method.detached webhook will be a no-op (already deleted locally).
        const deleted = await this.repo.softDelete(id);
        if (!deleted) throw new NotFoundError(`Payment method ${id} not found`);

        try {
            await stripe.paymentMethods.detach(existing.payment_method_stripe_pm_id);
        } catch (err: unknown) {
            // The local record is already soft-deleted. Log but don't throw — the PM
            // may already be detached on Stripe's side (e.g. customer was deleted).
            log.warn({ err, pmId: existing.payment_method_stripe_pm_id }, 'stripe.paymentMethods.detach failed after local soft-delete');
        }
    }

    private enforceScope(target: PaymentMethod, caller: JwtPayload): void {
        if (caller.user_role === 'super_admin') return;
        if (caller.user_role === 'driver') {
            if (target.billing_profile_user_id !== caller.sub) throw new ForbiddenError('Access denied to this payment method');
            return;
        }
        if (target.user_company_id !== caller.company_id) throw new ForbiddenError('Access denied to this payment method');
    }
}

function isUniqueViolation(err: unknown): boolean {
    return typeof err === 'object' && err !== null && (err as { code?: string }).code === '23505';
}
