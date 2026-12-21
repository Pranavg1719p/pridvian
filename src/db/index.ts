import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool, type PoolConfig } from 'pg';
import * as schema from './schema.ts';

declare global {
  var _postgresPool: Pool | undefined;
}

function getDatabaseUrl(): string {
  return (
    process.env['DATABASE_URL'] ||
    process.env['SUPABASE_DB_URL'] ||
    process.env['POSTGRES_URL'] ||
    ''
  ).trim();
}

export function isDatabaseConfigured(): boolean {
  return Boolean(getDatabaseUrl());
}

function isLocalhostUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return (
      parsed.hostname === 'localhost' ||
      parsed.hostname === '127.0.0.1' ||
      parsed.hostname === '::1'
    );
  } catch {
    return false;
  }
}

function normalizeConnectionString(rawUrl: string): string {
  if (!rawUrl) return '';
  try {
    const parsed = new URL(rawUrl);
    // node-postgres handles TLS via the explicit `ssl` option below; remove conflicting query flags
    if (parsed.searchParams.has('sslmode') && !isLocalhostUrl(rawUrl)) {
      parsed.searchParams.delete('sslmode');
    }
    return parsed.toString();
  } catch {
    return rawUrl;
  }
}

function buildSslConfig(rawUrl: string): PoolConfig['ssl'] {
  if (!rawUrl || isLocalhostUrl(rawUrl)) return false;
  const caCert = process.env['DATABASE_SSL_CA']?.trim();
  if (caCert) {
    return {
      ca: caCert.replace(/\\n/g, '\n'),
      rejectUnauthorized: true,
    };
  }
  // Supabase pooler certificates require TLS; set DATABASE_SSL_CA for strict CA pinning.
  return {
    rejectUnauthorized: process.env['DATABASE_SSL_STRICT'] === 'true',
  };
}

export const createPool = () => {
  if (!global._postgresPool) {
    const rawUrl = getDatabaseUrl();
    const isServerless = Boolean(process.env['VERCEL']);

    global._postgresPool = new Pool({
      connectionString: normalizeConnectionString(rawUrl) || undefined,
      ssl: buildSslConfig(rawUrl),
      max: isServerless ? 3 : 10,
      idleTimeoutMillis: isServerless ? 10000 : 30000,
      connectionTimeoutMillis: 15000,
      allowExitOnIdle: isServerless,
    });

    global._postgresPool.on('error', (err) => {
      console.error('Unexpected error on idle Supabase Postgres pool client:', err);
    });
  }
  return global._postgresPool;
};

const pool = createPool();
export const db = drizzle(pool, { schema });
