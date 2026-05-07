/**
 * Service layer for the billing-profiles module.
 *
 * @remarks
 * Owns business logic for the billing-profile resource: tenant scoping,
 * the "no active payment methods" guard on delete, and the
 * find-or-create-with-Stripe flow used by the payment-methods module.
 *
 * Billing profiles are **tenant-scoped** via the joined
 * `user_company_id` column — the {@link BillingProfilesService.enforceScope}
 * helper compares the row's company against the caller's JWT
 * `company_id` (with a `super_admin` escape hatch), matching the shape
 * used by {@link ../companies/companies.service.js | CompaniesService}.
 *
 * Controllers delegate to a fresh {@link BillingProfilesService}
 * instance per request, constructed with the request-scoped `pg.Pool`
 * so the underlying repository inherits the same connection pool.
 *
 * The free function {@link getOrCreateBillingProfile} sits outside the
 * service class because it is the entry point for the payment-methods
 * module's "ensure a profile exists before attaching a card" flow,
 * which has no `JwtPayload` available — it is invoked from a context
 * where the user id is the only available identity.
 *
 * @packageDocumentation
 */

import type { Pool } from 'pg';
import { BillingProfilesRepository } from './billing-profiles.repository.js';
import type { BillingProfile } from './billing-profiles.types.js';
import type { JwtPayload } from '../../types/jwt.types.js';
import { NotFoundError, ConflictError, ForbiddenError } from '../../errors/http-errors.js';
import { isPgError } from '../../errors/db-error-mapper.js';
import { createLogger } from '../../logger/index.js';
import { stripe } from '../../lib/stripe.js';

/**
 * Module-scoped logger. Tagging entries with `billing-profiles.service`
 * makes it easy to grep billing-profile failures out of the aggregated
 * log stream.
 */
const log = createLogger('billing-profiles.service');

/**
 * Postgres SQLSTATE for unique-constraint violations. Used by the race
 * recovery branch in {@link getOrCreateBillingProfile} below — that
 * branch wants to *recover* (return the winning row) rather than
 * translate the error to HTTP 409, so it cannot use `mapDbError`.
 */
const PG_UNIQUE_VIOLATION = '23505';

/**
 * Business logic for the billing-profile resource.
 *
 * @remarks
 * Stateless aside from its bound {@link BillingProfilesRepository};
 * safe to instantiate per request. All read methods enforce tenant
 * scoping through {@link BillingProfilesService.enforceScope}.
 */
export class BillingProfilesService {
    private readonly repo: BillingProfilesRepository;

    /**
     * @param pool - Request-scoped Postgres pool, normally `request.server.db`.
     */
    constructor(pool: Pool) {
        this.repo = new BillingProfilesRepository(pool);
    }

    /**
     * List billing profiles visible to the caller.
     *
     * @param caller - The authenticated user (from `request.user`).
     * @returns All non-deleted profiles for the caller's tenant; for
     *          `super_admin` callers, every profile in the system.
     *
     * @throws {@link ForbiddenError} When a non-super-admin caller has
     *         no `company_id` claim and therefore no tenant to scope by.
     */
    async getAll(caller: JwtPayload): Promise<BillingProfile[]> {
        if (caller.user_role === 'super_admin') return this.repo.findAll();
        if (caller.company_id === undefined) throw new ForbiddenError('No company assigned');
        return this.repo.findByCompanyId(caller.company_id);
    }

    /**
     * Look up a single billing profile by id.
     *
     * @param id - `billing_profile_id` requested in the URL.
     * @param caller - The authenticated user (from `request.user`).
     * @returns The matching {@link BillingProfile}.
     *
     * @throws {@link NotFoundError} When no row exists or the row is
     *         soft-deleted.
     * @throws {@link ForbiddenError} When the caller is not a
     *         `super_admin` and the profile belongs to another tenant.
     */
    async getById(id: number, caller: JwtPayload): Promise<BillingProfile> {
        const profile = await this.repo.findById(id);
        if (!profile) throw new NotFoundError(`Billing profile ${id} not found`);
        this.enforceScope(profile, caller);
        return profile;
    }

    /**
     * Soft-delete a billing profile.
     *
     * @param id - `billing_profile_id` of the row to remove.
     * @param caller - The authenticated user (from `request.user`).
     * @returns Resolves with no value on success.
     *
     * @throws {@link NotFoundError} When no row matched the supplied id
     *         or the row is already soft-deleted.
     * @throws {@link ForbiddenError} When the caller is not a
     *         `super_admin` and the profile belongs to another tenant.
     * @throws {@link ConflictError} When the profile still has at least
     *         one non-deleted payment method attached. The caller must
     *         remove the payment methods first.
     *
     * @remarks
     * Uses the soft-delete pattern: `billing_profile_deleted_at` is set
     * to `NOW()` rather than physically removing the row. This preserves
     * referential integrity for historical payment records that point
     * at the profile.
     */
    async delete(id: number, caller: JwtPayload): Promise<void> {
        const existing = await this.repo.findById(id);
        if (!existing) throw new NotFoundError(`Billing profile ${id} not found`);
        this.enforceScope(existing, caller);

        const hasCards = await this.repo.hasActivePaymentMethods(id);
        if (hasCards) {
            throw new ConflictError(
                'Billing profile has active payment methods and cannot be deleted'
            );
        }

        const deleted = await this.repo.softDelete(id);
        if (!deleted) throw new NotFoundError(`Billing profile ${id} not found`);
    }

    /**
     * Tenant-scope guard.
     *
     * @param target - The billing-profile row the caller is trying to access.
     * @param caller - The authenticated user (from `request.user`).
     *
     * @throws {@link ForbiddenError} When the caller is not a
     *         `super_admin` and the profile's joined `user_company_id`
     *         does not match the caller's `company_id` claim.
     *
     * @remarks
     * `super_admin` can touch any profile. Every other role is
     * restricted to the `company_id` recorded in their JWT. Centralising
     * the check here avoids drift between the read and delete paths.
     */
    private enforceScope(target: BillingProfile, caller: JwtPayload): void {
        if (caller.user_role === 'super_admin') return;
        if (target.user_company_id !== caller.company_id) {
            throw new ForbiddenError('Access denied to this billing profile');
        }
    }
}

/**
 * Find or lazily create the {@link BillingProfile} for a user, ensuring
 * a matching Stripe `Customer` exists alongside the database row.
 *
 * @param userId - The Keycloak user id (also the foreign key on
 *                 `billing_profiles.billing_profile_user_id`).
 * @param email - User email forwarded to Stripe; may be `null` if the
 *                profile is provisioned before email is known.
 * @param pool - Request-scoped Postgres pool.
 * @returns The existing or freshly created profile.
 *
 * @remarks
 * Sits outside the {@link BillingProfilesService} class because it is
 * called from contexts that have a `userId` but no `JwtPayload`
 * (notably the payment-methods setup-intent flow). It is safe to call
 * concurrently:
 *
 * 1. The Stripe `customers.create` call uses an idempotency key keyed
 *    by `userId` so retries do not produce duplicate Stripe customers.
 * 2. The database insert is wrapped in a unique-violation race-recovery
 *    branch — if two concurrent requests both pass the initial
 *    `findByUserId` lookup, the loser catches `23505` and re-fetches
 *    the row that the winner just inserted.
 *
 * Note on error handling: this function does **not** use
 * {@link mapDbError} for the unique violation because we want to
 * *recover* from the race (return the winner row) rather than translate
 * it to HTTP 409. The shared {@link isPgError} type guard is used for
 * the SQLSTATE check so the detection stays consistent with the rest
 * of the codebase.
 *
 * @throws Stripe SDK errors are logged and re-thrown unchanged; the
 *         global error handler maps them to HTTP responses.
 * @throws Postgres errors other than `23505` are logged and re-thrown.
 */
export async function getOrCreateBillingProfile(
    userId: string,
    email: string | null,
    pool: Pool
): Promise<BillingProfile> {
    const repo = new BillingProfilesRepository(pool);

    const existing = await repo.findByUserId(userId);
    if (existing) return existing;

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
        if (isPgError(err) && err.code === PG_UNIQUE_VIOLATION) {
            const raced = await repo.findByUserId(userId);
            if (raced) return raced;
        }
        log.error({ err, userId }, 'Failed to insert billing_profiles row');
        throw err;
    }
}
