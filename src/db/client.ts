import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import * as schema from "./schema";

const DATABASE_URL = process.env.DATABASE_URL ?? "";

if (!DATABASE_URL) {
  // Thrown lazily (on first query) rather than at import time so that
  // `next build` and routes that don't touch the DB keep working without it.
  console.warn(
    "DATABASE_URL is not set. Set it in .env.local (see .env.example).",
  );
}

// Reuse a single Pool across hot reloads in dev, and across warm serverless
// invocations, instead of opening a new one per request.
declare global {
  // eslint-disable-next-line no-var
  var __pgPool: Pool | undefined;
}

const pool =
  global.__pgPool ??
  new Pool({
    connectionString: DATABASE_URL,
    // Most managed Postgres providers (Neon, Supabase, Railway, RDS) require
    // TLS but use self-signed / provider certs, so we don't verify the CA.
    ssl: DATABASE_URL.includes("sslmode=disable")
      ? false
      : { rejectUnauthorized: false },
    max: 5,
  });

if (process.env.NODE_ENV !== "production") {
  global.__pgPool = pool;
}

export const db = drizzle(pool, { schema });
export type Database = typeof db;
