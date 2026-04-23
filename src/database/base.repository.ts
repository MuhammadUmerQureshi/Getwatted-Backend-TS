import type { Pool, PoolClient } from 'pg';

export interface QueryResult<T> {
    rows: T[];
    rowCount: number | null;
}

export abstract class BaseRepository {
    constructor(protected readonly pool: Pool | PoolClient) {}

    protected async query<T>(sql: string, params?: unknown[]): Promise<QueryResult<T>> {
        const result = await this.pool.query(sql, params);
        return result as QueryResult<T>;
    }
}
