import { defineConfig } from 'drizzle-kit';
import * as dotenv from 'dotenv';

dotenv.config();

const connectionUrl = (
  process.env['DIRECT_URL'] ||
  process.env['POSTGRES_URL_NON_POOLING'] ||
  process.env['DATABASE_URL'] ||
  process.env['SUPABASE_DB_URL'] ||
  process.env['POSTGRES_URL'] ||
  ''
).trim();

if (!connectionUrl) {
  throw new Error(
    'DATABASE_URL (or DIRECT_URL) must be set in environment variables for Supabase Postgres.'
  );
}

export default defineConfig({
  schema: './src/db/schema.ts',
  out: './drizzle',
  dialect: 'postgresql',
  schemaFilter: ['public'],
  dbCredentials: {
    url: connectionUrl,
    ssl: connectionUrl.includes('localhost') || connectionUrl.includes('127.0.0.1') ? false : 'require',
  },
  verbose: true,
});
