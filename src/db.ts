import { Pool, PoolClient } from "pg";
import { CONFIG } from "./config";

export const pool = new Pool({
  connectionString: CONFIG.pgUrl
});

// Helper to get a client, run some code, and release it
export async function withClient<T>(
  fn: (client: PoolClient) => Promise<T>
): Promise<T> {
  const client = await pool.connect();
  try {
    return await fn(client);
  } finally {
    client.release();
  }
}
