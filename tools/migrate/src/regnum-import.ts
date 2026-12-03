/**
 * Loads the RegNum snapshot (apps/phyloregnum/data/snapshot.json) into the database, through the
 * data model, as a rehearsal of importing FLMNH's export:
 *
 *   yarn workspace @ispn/regnum-db db:migrate        # once, and after schema changes
 *   yarn workspace @ispn/migrate regnum:import
 *
 * Replaces everything in the RegNum tables, so it can be rerun. Records are imported as they are,
 * whatever the validator finds (regnum:check lists that). DATABASE_URL comes from the environment
 * or apps/phyloregnum/.env.local.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { createDb, insertRegistration } from "@ispn/regnum-db";
import { sql } from "drizzle-orm";
import type { SnapshotFile } from "../../../packages/regnum-schema/src/snapshot.ts";
import { toRegistration } from "./regnum-model.ts";

const ROOT = path.join(import.meta.dirname, "../../..");

if (!process.env.DATABASE_URL) {
  try {
    process.loadEnvFile(path.join(ROOT, "apps/phyloregnum/.env.local"));
  } catch {
    // Reported by createDb below.
  }
}

/** Who imported the records, in place of a submitter's account. */
const IMPORTER = "import:phyloregnum.org";

async function main() {
  const db = createDb();
  const snapshot: SnapshotFile = JSON.parse(
    readFileSync(path.join(ROOT, "apps/phyloregnum/data/snapshot.json"), "utf8"),
  );

  // Everything else refers to these two, so CASCADE empties every RegNum table.
  await db.execute(sql`TRUNCATE registrations, publications RESTART IDENTITY CASCADE`);

  let done = 0;
  for (const record of snapshot.records) {
    await insertRegistration(db, { ...toRegistration(record), submitterId: IMPORTER });
    done++;
    if (done % 50 === 0) process.stdout.write(`\rImported ${done} of ${snapshot.records.length}`);
  }
  console.log(`\rImported ${done} of ${snapshot.records.length} records.`);

  // Total clades refer to their crown clade by number; link the rows now that all are in.
  const linked = await db.execute(
    sql`UPDATE definitions AS d SET crown_clade_id = r.id
          FROM registrations AS r
         WHERE d.crown_clade_number = r.number AND d.crown_clade_id IS NULL`,
  );
  console.log(`Linked ${linked.rowCount ?? 0} crown clades.`);
  await db.$client.end();
}

await main();
