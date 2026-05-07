/**
 * Database access layer for the billing-profiles module.
 *
 * @remarks
 * The repository is the only place in the module that issues SQL. It
 * exposes typed CRUD operations against the `billing_profiles` table
 * and hides connection-pool / parameter-binding mechanics from the
 * service layer.
 *
 * Every read path joins `billing_profiles` against `users` so the
 * caller can use the joined `user_company_id` column for tenant
 * scoping without issuing a second query. The shared SELECT lives in
 * the {@link JOIN_QUERY} constant to keep the column projection
 * identical across read methods.
 *
 * The class extends {@link BaseRepository} which provides the
 * underlying `query` helper bound to the request-scoped `pg.Pool`
 * (or `PoolClient` when called from inside a transaction).
 *
 * @packageDocumentation
 */

import type { Pool, PoolClient } from 'pg';
import { BaseRepository } from '../../database/base.repository.js';
import type { BillingProfile } from './billing-profiles.types.js';

/**
 * Shared `SELECT ... FROM billing_profiles JOIN users` projection used
 * by every read method.
 *
 * @remarks
 * Centralising the SELECT prevents column-list drift between read
 * methods — a bug where `findAll` exposes a column that `findById`
 * forgets is impossible if both call into the same template.
 */
const JOIN_QUERY = `
    SELECT
        bp.billing_profile_id,
        bp.billing_profile_user_id,
        bp.billing_profile_stripe_cus_id,
        bp.billing_profile_deleted_at,
        bp.created_at,
        bp.updated_at,
        u.user_email,
        u.user_first_name,
        u.user_last_name,
        u.user_company_id
    FROM billing_profiles bp
    JOIN users u ON u.user_id = bp.billing_profile_user_id
`;

/**
 * CRUD repository for the `billing_profiles` table.
 *
 * @remarks
 * Repository methods return raw rows and never throw business-level
 * errors; tenant scoping, "no active payment methods" guards, and
 * Stripe interactions are the responsibility of
 * {@link ../billing-profiles.service.js | BillingProfilesService}.
 *
 * All read methods filter out soft-deleted rows
 * (`billing_profile_deleted_at IS NULL`) so a caller never sees a
 * tombstoned profile.
 */
export class BillingProfilesRepository extends BaseRepository {
    /**
     * @param pool - Request-scoped pool, or a `PoolClient` if the
     *               caller is running inside an explicit transaction.
     */
    constructor(pool: Pool | PoolClient) {
        super(pool);
    }

    /**
     * Fetch every non-deleted billing profile, ordered by primary key.
     *
     * @returns All non-soft-deleted rows joined with their owning user.
     *
     * @remarks
     * The catalogue is small enough that pagination is unnecessary;
     * super-admin callers are the only ones who hit this path
     * unfiltered.
     */
    async findAll(): Promise<BillingProfile[]> {
        const result = await this.query<BillingProfile>(
            `${JOIN_QUERY} WHERE bp.billing_profile_deleted_at IS NULL ORDER BY bp.billing_profile_id`
        );
        return result.rows;
    }

    /**
     * Fetch every non-deleted billing profile owned by users in a
     * single tenant.
     *
     * @param companyId - The `users.user_company_id` value to filter by.
     * @returns Profiles whose owning user belongs to the supplied tenant.
     */
    async findByCompanyId(companyId: number): Promise<BillingProfile[]> {
        const result = await this.query<BillingProfile>(
            `${JOIN_QUERY} WHERE u.user_company_id = $1 AND bp.billing_profile_deleted_at IS NULL ORDER BY bp.billing_profile_id`,
            [companyId]
        );
        return result.rows;
    }

    /**
     * Look up the profile for a specific user.
     *
     * @param userId - Keycloak user id stored in
     *                 `billing_profile_user_id`.
     * @returns The matching {@link BillingProfile}, or `null` if the
     *          user has no profile yet (or has only a soft-deleted one).
     *
     * @remarks
     * Used by {@link getOrCreateBillingProfile} for both the initial
     * "does this user already have a profile?" check and for race
     * recovery when a concurrent insert wins.
     */
    async findByUserId(userId: string): Promise<BillingProfile | null> {
        const result = await this.query<BillingProfile>(
            `${JOIN_QUERY} WHERE bp.billing_profile_user_id = $1 AND bp.billing_profile_deleted_at IS NULL`,
            [userId]
        );
        return result.rows[0] ?? null;
    }

    /**
     * Look up a single billing profile by primary key.
     *
     * @param id - Surrogate `billing_profile_id` to search for.
     * @returns The matching {@link BillingProfile}, or `null` if no row
     *          exists or the row is soft-deleted.
     */
    async findById(id: number): Promise<BillingProfile | null> {
        const result = await this.query<BillingProfile>(
            `${JOIN_QUERY} WHERE bp.billing_profile_id = $1 AND bp.billing_profile_deleted_at IS NULL`,
            [id]
        );
        return result.rows[0] ?? null;
    }

    /**
     * Insert a new billing profile.
     *
     * @param userId - Keycloak user id this profile belongs to.
     * @param stripeCusId - The Stripe `Customer` id this profile mirrors.
     * @returns The freshly inserted row, re-fetched through
     *          {@link BillingProfilesRepository.findById} so the result
     *          includes the joined user columns.
     *
     * @remarks
     * The two-step insert + re-fetch keeps the projection identical to
     * every other read path. The unique constraint on
     * `billing_profile_user_id` raises a Postgres unique violation
     * (`SQLSTATE 23505`) on duplicates; the caller is responsible for
     * deciding whether to recover (concurrent-create race) or surface
     * the error.
     */
    async create(userId: string, stripeCusId: string): Promise<BillingProfile> {
        const result = await this.query<{ billing_profile_id: number }>(
            `INSERT INTO billing_profiles (billing_profile_user_id, billing_profile_stripe_cus_id)
             VALUES ($1, $2)
             RETURNING billing_profile_id`,
            [userId, stripeCusId]
        );
        return this.findById(result.rows[0].billing_profile_id) as Promise<BillingProfile>;
    }

    /**
     * Soft-delete a billing profile.
     *
     * @param id - Surrogate `billing_profile_id` of the row to remove.
     * @returns `true` if a row was tombstoned, `false` if no matching
     *          non-deleted row was found.
     *
     * @remarks
     * Sets both `billing_profile_deleted_at` and `updated_at` to
     * `NOW()`. Already-deleted rows are not re-tombstoned (the
     * `IS NULL` guard short-circuits).
     */
    async softDelete(id: number): Promise<boolean> {
        const result = await this.query(
            `UPDATE billing_profiles
             SET billing_profile_deleted_at = NOW(), updated_at = NOW()
             WHERE billing_profile_id = $1 AND billing_profile_deleted_at IS NULL`,
            [id]
        );
        return (result.rowCount ?? 0) > 0;
    }

    /**
     * Check whether a billing profile still has any non-deleted payment
     * methods attached.
     *
     * @param id - Surrogate `billing_profile_id` to check.
     * @returns `true` if at least one active payment method points at
     *          the profile.
     *
     * @remarks
     * Used by the service layer to refuse soft-deletes while attached
     * cards still reference the profile, surfaced as a 409 to the
     * caller.
     */
    async hasActivePaymentMethods(id: number): Promise<boolean> {
        const result = await this.query<{ count: string }>(
            `SELECT COUNT(*) AS count FROM payment_methods
             WHERE payment_method_profile_id = $1 AND payment_method_deleted_at IS NULL`,
            [id]
        );
        return parseInt(result.rows[0]?.count ?? '0', 10) > 0;
    }
}
