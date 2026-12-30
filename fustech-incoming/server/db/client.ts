import { createClient, type Client } from '@libsql/client/web';

// Turso connection for the Cloudflare server. The URL and token come from secrets, never from the code.
export interface DbEnv {
  TURSO_DATABASE_URL?: string;
  TURSO_AUTH_TOKEN?: string;
}

export function createDb(env: DbEnv): Client {
  if (!env.TURSO_DATABASE_URL) throw new Error('TURSO_DATABASE_URL is not set');
  return createClient({ url: env.TURSO_DATABASE_URL, authToken: env.TURSO_AUTH_TOKEN });
}
