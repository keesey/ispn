import { defineConfig } from "drizzle-kit";

// DATABASE_URL is set once, in the RegNum app's .env.local (see its .env.example).
if (!process.env.DATABASE_URL) {
  try {
    process.loadEnvFile("../../apps/phyloregnum/.env.local");
  } catch {
    // Not there: drizzle-kit commands that need the database will say so.
  }
}

/** drizzle-kit: `yarn workspace @ispn/regnum-db db:generate` writes SQL migrations to ./migrations. */
export default defineConfig({
  dialect: "postgresql",
  schema: "./src/schema.ts",
  out: "./migrations",
  dbCredentials: { url: process.env.DATABASE_URL ?? "" },
});
