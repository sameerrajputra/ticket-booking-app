import pg from 'pg';
import { env } from '../config/env.config.js';

// One shared pool per process
export const pool = new pg.Pool({
  connectionString: env.DATABASE_URL,
  max: env.DB_POOL_MAX,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 5_000,
});


pg.types.setTypeParser(pg.types.builtins.INT8, (v) => Number(v));

export type DbClient = pg.PoolClient;

/**
 * Run `fn` inside a single transaction on one dedicated connection.
 */
export async function withTransaction<T>(fn: (client: DbClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {
      /* connection may already be broken; original error is more useful */
    });
    throw err;
  } finally {
    client.release();
  }
}
