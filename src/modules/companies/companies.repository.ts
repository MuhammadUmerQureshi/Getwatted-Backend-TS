import { Pool } from 'pg';
import { BaseRepository } from '../../database/base.repository.js';
import { Company, CreateCompanyBody, UpdateCompanyBody } from './companies.types.js';

export class CompanyRepository extends BaseRepository {
  constructor(pool: Pool) {
    super(pool);
  }

  findAll(): Promise<Company[]> {
    return this.query<Company>(
      `SELECT * FROM companies ORDER BY company_id`,
    );
  }

  findById(id: number): Promise<Company | null> {
    return this.queryOne<Company>(
      `SELECT * FROM companies WHERE company_id = $1`,
      [id],
    );
  }

  findByName(name: string): Promise<Company | null> {
    return this.queryOne<Company>(
      `SELECT * FROM companies WHERE company_name = $1`,
      [name],
    );
  }

  create(body: CreateCompanyBody): Promise<Company | null> {
    return this.queryOne<Company>(
      `INSERT INTO companies (company_name, company_enabled, company_home_photo, company_brand_colour, company_brand_logo, company_brand_favicon)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [
        body.company_name,
        body.company_enabled ?? true,
        body.company_home_photo ?? null,
        body.company_brand_colour ?? null,
        body.company_brand_logo ?? null,
        body.company_brand_favicon ?? null,
      ],
    );
  }

  update(id: number, body: UpdateCompanyBody): Promise<Company | null> {
    const fields: string[] = [];
    const values: unknown[] = [];
    let idx = 1;

    for (const [key, val] of Object.entries(body)) {
      if (val !== undefined) {
        fields.push(`${key} = $${idx++}`);
        values.push(val);
      }
    }

    if (fields.length === 0) return Promise.resolve(null);

    values.push(id);
    return this.queryOne<Company>(
      `UPDATE companies SET ${fields.join(', ')}, updated_at = NOW()
       WHERE company_id = $${idx}
       RETURNING *`,
      values,
    );
  }

  async delete(id: number): Promise<boolean> {
    const count = await this.execute(
      `DELETE FROM companies WHERE company_id = $1`,
      [id],
    );
    return count > 0;
  }
}
