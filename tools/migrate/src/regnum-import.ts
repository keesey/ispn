/**
 * Loads RegNum's records into the database, through the data model: from the old database's
 * dump, or else the public snapshot (see regnum-source.ts).
 *
 *   yarn workspace @ispn/regnum-db db:migrate        # once, and after schema changes
 *   yarn workspace @ispn/migrate regnum:import [path/to/dump.sql.gz]
 *
 * Replaces everything in the RegNum tables, so it can be rerun, except old accounts and who has
 * claimed them (packages/regnum-db/src/legacy.ts), which are updated. Records are imported as they are,
 * whatever the validator finds (regnum:check lists that).
 */
import { createDb, insertRegistration, upsertLegacyAccounts } from "@ispn/regnum-db";
import { sql } from "drizzle-orm";
import { loadSource } from "./regnum-source.ts";

async function main() {
  const source = loadSource();
  console.log(`Importing ${source.description}.`);
  const db = createDb();

  // Everything else refers to these two, so CASCADE empties every RegNum table.
  await db.execute(sql`TRUNCATE registrations, publications RESTART IDENTITY CASCADE`);

  const statuses = new Map<string, number>();
  let done = 0;
  for (const { registration } of source.records) {
    await insertRegistration(db, registration);
    statuses.set(registration.status, (statuses.get(registration.status) ?? 0) + 1);
    done++;
    if (done % 50 === 0) process.stdout.write(`\rImported ${done} of ${source.records.length}`);
  }
  console.log(`\rImported ${done} of ${source.records.length} records:`);
  for (const [status, count] of statuses) console.log(`  ${count} ${status}`);

  // Total clades refer to their crown clade by number; link the rows now that all are in.
  const linked = await db.execute(
    sql`UPDATE definitions AS d SET crown_clade_id = r.id
          FROM registrations AS r
         WHERE d.crown_clade_number = r.number AND d.crown_clade_id IS NULL`,
  );
  console.log(`Linked ${linked.rowCount ?? 0} crown clades.`);

  // The old accounts, which own the submissions above. Kept between imports, with any claims.
  if (source.legacyAccounts) {
    const accounts = await upsertLegacyAccounts(db, source.legacyAccounts);
    console.log(`Imported ${accounts} old accounts.`);
  }
  await db.$client.end();
}

await main();
