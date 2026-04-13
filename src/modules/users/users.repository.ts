import { Pool } from 'pg';
import { BaseRepository } from '../../database/base.repository.js';
import { User, CreateUserBody, UpdateUserBody } from './users.types.js';

export class UserRepository extends BaseRepository {
  constructor(pool: Pool) {
    super(pool);
  }

  findAll(): Promise<User[]> {
    return this.query<User>(`SELECT * FROM users ORDER BY created_at DESC`);
  }

  findAllByCompany(companyId: number): Promise<User[]> {
    return this.query<User>(
      `SELECT * FROM users WHERE user_company_id = $1 ORDER BY created_at DESC`,
      [companyId],
    );
  }

  findById(id: string): Promise<User | null> {
    return this.queryOne<User>(`SELECT * FROM users WHERE user_id = $1`, [id]);
  }

  findByEmail(email: string): Promise<User | null> {
    return this.queryOne<User>(`SELECT * FROM users WHERE user_email = $1`, [email]);
  }

  create(keycloakId: string, body: CreateUserBody): Promise<User | null> {
    return this.queryOne<User>(
      `INSERT INTO users (user_id, user_role_id, user_first_name, user_last_name, user_email, user_phone, user_company_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
      [
        keycloakId,
        body.role_id,
        body.first_name,
        body.last_name,
        body.email,
        body.phone ?? null,
        body.company_id ?? null,
      ],
    );
  }

  update(id: string, body: UpdateUserBody): Promise<User | null> {
    const fields: string[] = [];
    const values: unknown[] = [];
    let idx = 1;

    const colMap: Record<string, string> = {
      first_name: 'user_first_name',
      last_name: 'user_last_name',
      phone: 'user_phone',
    };

    for (const [key, val] of Object.entries(body)) {
      if (val !== undefined && key !== 'password') {
        const col = colMap[key] ?? key;
        fields.push(`${col} = $${idx++}`);
        values.push(val);
      }
    }

    if (fields.length === 0) return Promise.resolve(null);

    values.push(id);
    return this.queryOne<User>(
      `UPDATE users SET ${fields.join(', ')}, updated_at = NOW()
       WHERE user_id = $${idx}
       RETURNING *`,
      values,
    );
  }

  async delete(id: string): Promise<boolean> {
    const count = await this.execute(`DELETE FROM users WHERE user_id = $1`, [id]);
    return count > 0;
  }
}
