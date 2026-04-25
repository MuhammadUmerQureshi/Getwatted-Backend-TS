import type { Pool } from 'pg';
import { BillingProfilesRepository } from './billing-profiles.repository.js';
import type { BillingProfile } from './billing-profiles.types.js';
import type { JwtPayload } from '../../types/jwt.types.js';
import { NotFoundError, ConflictError, ForbiddenError } from '../../errors/http-errors.js';
import { createLogger } from '../../logger/index.js';
import { stripe } from '../../lib/stripe.js';

const log = createLogger('billing-profiles.service');

export class BillingProfilesService {
    private readonly repo: BillingProfilesRepository;

    constructor(pool: Pool) {
        this.repo = new BillingProfilesRepository(pool);
    }

    async getAll(caller: JwtPayload): Promise<BillingProfile[]> {
        if (caller.user_role === 'super_admin') return this.repo.findAll();
        if (caller.company_id === undefined) throw new ForbiddenError('No company assigned');
        return this.repo.findByCompanyId(caller.company_id);
    }

    async getById(id: number, caller: JwtPayload): Promise<BillingProfile> {
        const profile = await this.repo.findById(id);
        if (!profile) throw new NotFoundError(`Billing profile ${id} not found`);
        this.enforceScope(profile, caller);
        return profile;
    }

    async delete(id: number, caller: JwtPayload): Promise<void> {
        const existing = await this.repo.findById(id);
        if (!existing) throw new NotFoundError(`Billing profile ${id} not found`);
        this.enforceScope(existing, caller);

        const hasCards = await this.repo.hasActivePaymentMethods(id);
        if (hasCards) throw new ConflictError('Billing profile has active payment methods and cannot be deleted');

        const deleted = await this.repo.softDelete(id);
        if (!deleted) throw new NotFoundError(`Billing profile ${id} not found`);
    }

    private enforceScope(target: BillingProfile, caller: JwtPayload): void {
        if (caller.user_role === 'super_admin') return;
        if (target.user_company_id !== caller.company_id) throw new ForbiddenError('Access denied to this billing profile');
    }
}

/**
 * Finds or creates a BillingProfile for a given user, ensuring a matching Stripe Customer exists.
 * Safe to call concurrently — unique constraints handle races.
 */
export async function getOrCreateBillingProfile(
    userId: string,
    email: string | null,
    pool: Pool
): Promise<BillingProfile> {
    const repo = new BillingProfilesRepository(pool);

    const existing = await repo.findByUserId(userId);
    if (existing) return existing;

    // Create Stripe Customer first; idempotency key prevents duplicate customers on retry.
    let stripeCust: Awaited<ReturnType<typeof stripe.customers.create>>;
    try {
        stripeCust = await stripe.customers.create(
            { email: email ?? undefined, metadata: { user_id: userId } },
            { idempotencyKey: `profile_create:${userId}` }
        );
    } catch (err) {
        log.error({ err, userId }, 'stripe.customers.create failed');
        throw err;
    }

    try {
        return await repo.create(userId, stripeCust.id);
    } catch (err: unknown) {
        // Concurrent request won the race — fetch and return the winner.
        if (isUniqueViolation(err)) {
            const raced = await repo.findByUserId(userId);
            if (raced) return raced;
        }
        log.error({ err, userId }, 'Failed to insert billing_profiles row');
        throw err;
    }
}

function isUniqueViolation(err: unknown): boolean {
    return typeof err === 'object' && err !== null && (err as { code?: string }).code === '23505';
}
