import type { Config } from "drizzle-kit";

// Loads .env.local / .env automatically for `dotenv`-style DATABASE_URL.
// Next.js loads these for `next dev`/`next build`, but drizzle-kit is a
// separate CLI so we read process.env directly here.
const DATABASE_URL = process.env.DATABASE_URL ?? "";

export default {
  schema: "./src/db/schema.ts",
  out: "./src/db/migrations",
  dialect: "postgresql",
  dbCredentials: {
    url: DATABASE_URL,
  },
  strict: true,
  verbose: true,
} satisfies Config;
