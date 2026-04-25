/**
 * Database access layer for the companies module.
 *
 * @remarks
 * The repository is the only place in the module that issues SQL. It
 * exposes typed CRUD operations against the `companies` table and hides
 * connection-pool / parameter-binding mechanics from the service layer.
 *
 * The class extends {@link BaseRepository} which provides the underlying
 * `query` helper bound to the request-scoped `pg.Pool`.
 *
 * @packageDocumentation
 */

import { BaseRepository } from '../../database/base.repository.js';
import type { Company, UpdateCompanyBody } from './companies.types.js';

/**
 * CRUD repository for the `companies` table.
 *
 * @remarks
 * Repository methods return raw rows and never throw business-level errors;
 * mapping not-found rows or unique-violation codes to HTTP errors is the
 * responsibility of {@link ../companies.service.js | CompaniesService}.
 */
export class CompaniesRepository extends BaseRepository {
    /**
     * Fetch every company in the table, ordered by primary key.
     *
     * @returns All rows in the `companies` table.
     *
     * @remarks
     * Stable ordering by `company_id` keeps list responses deterministic
     * for clients and tests. There is currently no pagination — the
     * `companies` table is expected to stay small (one row per tenant).
     */
    async findAll(): Promise<Company[]> {
        const result = await this.query<Company>(
            'SELECT * FROM companies ORDER BY company_id'
        );
        return result.rows;
    }

    /**
     * Look up a single company by primary key.
     *
     * @param id - Surrogate `company_id` to search for.
     * @returns The matching {@link Company}, or `null` if no row exists.
     */
    async findById(id: number): Promise<Company | null> {
        const result = await this.query<Company>(
            'SELECT * FROM companies WHERE company_id = $1',
            [id]
        );
        return result.rows[0] ?? null;
    }

    /**
     * Insert a new row into the `companies` table.
     *
     * @param companyName - Display name of the new tenant. Must be unique.
     * @param homePhoto - Optional home/landing photo URL.
     * @param brandColour - Optional primary brand colour.
     * @param brandLogo - Optional brand logo URL.
     * @param brandFavicon - Optional brand favicon URL.
     * @returns The freshly inserted row, including database-assigned
     *          fields (`company_id`, `created_at`, `updated_at`,
     *          `company_enabled`).
     *
     * @remarks
     * Optional URL fields default to `null` so the column constraints
     * accept them. A duplicate `company_name` raises a Postgres unique
     * violation (`SQLSTATE 23505`); the service layer catches that and
     * re-throws a {@link ConflictError}.
     */
    async create(
        companyName: string,
        homePhoto?: string,
        brandColour?: string,
        brandLogo?: string,
        brandFavicon?: string
    ): Promise<Company> {
        const result = await this.query<Company>(
            `INSERT INTO companies (company_name, company_home_photo, company_brand_colour, company_brand_logo, company_brand_favicon)
             VALUES ($1, $2, $3, $4, $5)
             RETURNING *`,
            [companyName, homePhoto ?? null, brandColour ?? null, brandLogo ?? null, brandFavicon ?? null]
        );
        return result.rows[0];
    }

    /**
     * Apply a partial update to a company row.
     *
     * @param id - Surrogate `company_id` of the row to update.
     * @param fields - Subset of {@link UpdateCompanyBody} fields to write.
     *                 Keys that are `undefined` are skipped, so callers can
     *                 pass through a request body verbatim without
     *                 stripping absent fields first.
     * @returns The updated row, or `null` if no row matched the supplied id.
     *
     * @remarks
     * The SQL is constructed dynamically so only the supplied columns
     * appear in the `SET` clause, avoiding overwrites with stale data.
     * `updated_at` is always refreshed to `NOW()`. Parameter binding is
     * still index-based ($1, $2, ...) so the query is safe from SQL
     * injection despite the dynamic concatenation.
     *
     * Like {@link CompaniesRepository.create}, a duplicate `company_name`
     * surfaces as a Postgres `23505` and is mapped to a
     * {@link ConflictError} by the service layer.
     */
    async update(id: number, fields: UpdateCompanyBody): Promise<Company | null> {
        const setClauses: string[] = [];
        const values: unknown[] = [];
        let idx = 1;

        if (fields.company_name !== undefined) { setClauses.push(`company_name = $${idx++}`); values.push(fields.company_name); }
        if (fields.company_enabled !== undefined) { setClauses.push(`company_enabled = $${idx++}`); values.push(fields.company_enabled); }
        if (fields.company_home_photo !== undefined) { setClauses.push(`company_home_photo = $${idx++}`); values.push(fields.company_home_photo); }
        if (fields.company_brand_colour !== undefined) { setClauses.push(`company_brand_colour = $${idx++}`); values.push(fields.company_brand_colour); }
        if (fields.company_brand_logo !== undefined) { setClauses.push(`company_brand_logo = $${idx++}`); values.push(fields.company_brand_logo); }
        if (fields.company_brand_favicon !== undefined) { setClauses.push(`company_brand_favicon = $${idx++}`); values.push(fields.company_brand_favicon); }

        setClauses.push(`updated_at = NOW()`);
        values.push(id);

        const result = await this.query<Company>(
            `UPDATE companies SET ${setClauses.join(', ')} WHERE company_id = $${idx} RETURNING *`,
            values
        );
        return result.rows[0] ?? null;
    }

    /**
     * Delete a company row by primary key.
     *
     * @param id - Surrogate `company_id` of the row to delete.
     * @returns `true` if a row was removed, `false` if no row matched.
     *
     * @remarks
     * Companies with dependent rows (e.g. users referencing the company)
     * cannot be deleted; the database raises a foreign-key violation
     * (`SQLSTATE 23503`) which the service maps to a {@link ConflictError}.
     */
    async delete(id: number): Promise<boolean> {
        const result = await this.query(
            'DELETE FROM companies WHERE company_id = $1',
            [id]
        );
        return (result.rowCount ?? 0) > 0;
    }
}
