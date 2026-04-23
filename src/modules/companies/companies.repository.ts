import { BaseRepository } from '../../database/base.repository.js';
import type { Company, UpdateCompanyBody } from './companies.types.js';

export class CompaniesRepository extends BaseRepository {
    async findAll(): Promise<Company[]> {
        const result = await this.query<Company>(
            'SELECT * FROM companies ORDER BY company_id'
        );
        return result.rows;
    }

    async findById(id: number): Promise<Company | null> {
        const result = await this.query<Company>(
            'SELECT * FROM companies WHERE company_id = $1',
            [id]
        );
        return result.rows[0] ?? null;
    }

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

    async delete(id: number): Promise<boolean> {
        const result = await this.query(
            'DELETE FROM companies WHERE company_id = $1',
            [id]
        );
        return (result.rowCount ?? 0) > 0;
    }
}