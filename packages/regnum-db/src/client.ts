import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema.ts";

/**
 * The database, from DATABASE_URL (e.g. postgres://regnum:regnum@127.0.0.1:5433/regnum locally;
 * Neon in production). One pool per process, kept small: a Next.js build runs a process per CPU,
 * and serverless functions run many processes, all sharing the server's connection limit.
 */
export function createDb(url = process.env.DATABASE_URL) {
  if (!url) throw new Error("DATABASE_URL is not set");
  return drizzle(new Pool({ connectionString: url, max: 3, idleTimeoutMillis: 10_000 }), {
    schema,
  });
}

export type Db = ReturnType<typeof createDb>;

let shared: Db | undefined;

/** The process's shared connection, created on first use. */
export function db(): Db {
  shared ??= createDb();
  return shared;
}
