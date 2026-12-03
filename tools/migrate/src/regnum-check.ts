/**
 * Checks RegNum's records against the data model and the Code's rules, and reports what the
 * validator finds, by kind, and the species the specifier backfill couldn't resolve:
 *
 *   yarn workspace @ispn/migrate regnum:check [path/to/dump.sql.gz]
 *
 * Reads the same source as regnum:import (regnum-source.ts).
 */
import { checkRegistration, type Issue } from "../../../packages/regnum-schema/src/validate.ts";
import { loadSource } from "./regnum-source.ts";

const source = loadSource();
const byKind = new Map<string, { issue: Issue; numbers: number[] }>();
let clean = 0;
for (const { registration } of source.records) {
  // Through the schema as well as the rules, as data from outside would be.
  const { issues } = checkRegistration(registration);
  if (!issues.length) clean++;
  const number = registration.number?.value ?? 0;
  for (const issue of issues) {
    const key = `${issue.severity} | ${issue.provision} | ${issue.message}`;
    const entry = byKind.get(key) ?? { issue, numbers: [] };
    if (!entry.numbers.includes(number)) entry.numbers.push(number);
    byKind.set(key, entry);
  }
}
console.log(`${source.description}: ${clean} with no issues.\n`);
for (const [key, { numbers }] of [...byKind].sort(
  (a, b) => b[1].numbers.length - a[1].numbers.length,
)) {
  console.log(`${String(numbers.length).padStart(4)}  ${key}`);
  console.log(`      e.g. ${numbers.slice(0, 8).join(", ")}`);
}

// Public records only: the rest are private submissions.
const unresolved = source.records.filter(
  ({ registration, backfill }) =>
    (registration.status === "published" || registration.status === "registered") &&
    backfill?.unresolved.length,
);
const added = source.records.reduce((n, { backfill }) => n + (backfill?.added.length ?? 0), 0);
if (source.records.some(({ backfill }) => backfill)) {
  console.log(`\nSpecifiers restored from the definitions: ${added}.`);
  console.log(
    `Species named in public records' abbreviations whose authors and year the definition doesn't give (${unresolved.length} records):`,
  );
  for (const { registration, backfill } of unresolved) {
    const name = registration.kind === "name" ? registration.name.spelling : "";
    console.log(`  ${registration.number?.value} ${name}: ${backfill!.unresolved.join(", ")}`);
  }
}
