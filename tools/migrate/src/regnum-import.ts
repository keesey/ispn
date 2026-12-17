/**
 * Loads RegNum's records into the database, through the data model: from the old database's
 * dump, or else the public snapshot (see regnum-source.ts).
 *
 *   yarn workspace @ispn/regnum-db db:migrate        # once, and after schema changes
 *   yarn workspace @ispn/migrate regnum:import [path/to/dump.sql.gz] [--production] [--force]
 *
 * Replaces everything in the RegNum tables, so it can be rerun, except old accounts and who has
 * claimed them (packages/regnum-db/src/legacy.ts), which are updated. Records are imported as they are,
 * whatever the validator finds (regnum:check lists that), with the taxonomic records and extant
 * marks kept in the repository (taxa-links.ts).
 *
 * Because it replaces everything, it first checks that it would lose nothing it can't put back,
 * and stops if it would:
 *
 * - records that aren't in the source, or that were changed on the site (submissions, drafts,
 *   reviews);
 * - taxonomic records or extant marks on public records that aren't kept in the repository (run
 *   regnum:taxa --apply, which saves them, and commit them).
 *
 * Unpublished records' taxonomic records and marks aren't kept (they are private): it says how
 * many will go, and regnum:taxa --apply --extant puts them back. --force imports anyway.
 *
 * It imports into a local database only, unless given --production; back that database up first
 * (a Neon branch).
 */
import { createDb, insertRegistration, tables as t, upsertLegacyAccounts } from "@ispn/regnum-db";
import { sql } from "drizzle-orm";
import { loadSource } from "./regnum-source.ts";
import {
  applySaved,
  describe,
  expected,
  isPublic,
  linkKey,
  loadHeld,
  markKey,
} from "./taxa-links.ts";

const args = process.argv.slice(2);
const flags = new Set(args.filter((a) => a.startsWith("--")));
const dump = args.find((a) => !a.startsWith("--"));

/** Whether the database is on this machine. */
function isLocal(url: string | undefined): boolean {
  if (!url) return true;
  const host = new URL(url).hostname;
  return host === "localhost" || host === "127.0.0.1" || host === "::1" || host === "[::1]";
}

async function main() {
  if (!isLocal(process.env.DATABASE_URL) && !flags.has("--production")) {
    throw new Error(
      `DATABASE_URL is not a local database (${new URL(process.env.DATABASE_URL!).hostname}). ` +
        "To replace everything in it, back it up and pass --production.",
    );
  }
  const source = loadSource(dump ?? process.env.REGNUM_DUMP);
  console.log(`Importing ${source.description}.`);
  const registrations = source.records.map((r) => r.registration);
  const misfits = applySaved(registrations);
  for (const m of misfits) console.warn(`Saved taxonomic data that no longer fits: ${m}`);

  const db = createDb();
  const lost = await whatWouldBeLost(db, registrations);
  if (lost.length && !flags.has("--force")) {
    console.error(
      "Not importing: that would lose what the database holds and the import can't put back.",
    );
    for (const line of lost) console.error(`  ${line}`);
    console.error("Save or redo these first, or pass --force to import anyway.");
    await db.$client.end();
    process.exitCode = 1;
    return;
  }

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

/** What the database holds that importing these records would lose, for a person to read. */
async function whatWouldBeLost(
  db: ReturnType<typeof createDb>,
  registrations: Parameters<typeof expected>[0],
): Promise<string[]> {
  const rows = await db
    .select({
      number: t.registrations.number,
      status: t.registrations.status,
      edited: sql<boolean>`${t.registrations.updatedAt} > ${t.registrations.createdAt}`,
    })
    .from(t.registrations);
  if (!rows.length) return [];
  const lines: string[] = [];
  const numbers = new Set<number | null>(registrations.map((r) => r.number?.value ?? null));
  const list = (numbers: (number | null)[]) =>
    numbers
      .slice(0, 20)
      .map((n) => `#${n}`)
      .join(", ") + (numbers.length > 20 ? ", …" : "");

  const added = rows.filter((r) => !numbers.has(r.number)).map((r) => r.number);
  if (added.length) lines.push(`${added.length} records not in the source: ${list(added)}`);
  const edited = rows.filter((r) => r.edited && numbers.has(r.number)).map((r) => r.number);
  if (edited.length) lines.push(`${edited.length} records changed on the site: ${list(edited)}`);

  const held = await loadHeld(db);
  const keep = expected(registrations);
  const gone = [
    ...held.links.filter((l) => !keep.has(linkKey(l))),
    ...held.marks.filter((m) => !keep.has(markKey(m))),
  ];
  const publicGone = gone.filter((x) => isPublic(held.status.get(x.number)));
  if (publicGone.length) {
    lines.push(
      `${publicGone.length} taxonomic records or extant marks on public records, not kept in the ` +
        "repository (regnum:taxa --apply saves them):",
      ...publicGone.slice(0, 20).map((x) => `  ${describe(x)}`),
      ...(publicGone.length > 20 ? ["  …"] : []),
    );
  }
  const privateGone = gone.length - publicGone.length;
  if (privateGone) {
    console.warn(
      `${privateGone} taxonomic records or extant marks on unpublished records will go; ` +
        "regnum:taxa --apply --extant puts them back.",
    );
  }
  return lines;
}

await main();
