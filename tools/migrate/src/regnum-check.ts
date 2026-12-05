/**
 * Checks RegNum's records against the data model and the Code's rules, and reports what the
 * validator finds, by kind, and the species the specifier backfill couldn't resolve:
 *
 *   yarn workspace @ispn/migrate regnum:check [path/to/dump.sql.gz]
 *
 * Reads the same source as regnum:import (regnum-source.ts).
 */
import { checkRegistration, type Issue } from "../../../packages/regnum-schema/src/validate.ts";
import { authorityAfter, misspelledSpecies, speciesName } from "./regnum-legacy.ts";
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

// Species a public record's definition names, with an authority, that none of its specifiers is:
// the old abbreviations sometimes name a different species, so the backfill missed them.
const SPECIES = /(?<![\p{L}-])(\p{Lu}\p{Ll}+)(\s+\([^)]*\))?\s+(\p{Ll}[\p{Ll}-]+)(?![\p{L}-])/gu;

/**
 * The name a species has now, when the definition gives one: "Hirundo (now Apus) apus" is Apus
 * apus, and "Fringilla domestica (now Passer domesticus)" is Passer domesticus.
 */
function currentName(genus: string, aside: string | undefined, epithet: string, after: string) {
  const now = /\((?:now|currently)\s+(\p{Lu}\p{Ll}+)\)/u;
  const inside = aside?.match(now)?.[1];
  if (inside) return `${inside} ${epithet}`;
  const following = after.match(/^\s*\((?:now|currently)\s+(\p{Lu}\p{Ll}+\s+\p{Ll}[\p{Ll}-]+)\)/u)?.[1];
  return following ?? `${genus} ${epithet}`;
}

/** Lowercase words joining authors' names, which aren't epithets: "Shear and Dodge". */
const JOINING = new Set([
  "and",
  "or",
  "in",
  "ex",
  "et",
  "al",
  "de",
  "da",
  "del",
  "der",
  "den",
  "di",
  "du",
  "la",
  "le",
  "van",
  "von",
  "y",
  "e",
]);

const missing: string[] = [];
for (const { registration } of source.records) {
  if (registration.status !== "published" && registration.status !== "registered") continue;
  if (registration.kind !== "name") continue;
  const plain = registration.definition.text.replace(/_/g, "");
  const specified = new Set(
    registration.definition.specifiers.flatMap((s) =>
      s.kind === "species" ? [speciesName(s.name).toLowerCase()] : [],
    ),
  );
  const found = new Map<string, string>();
  for (const match of plain.matchAll(SPECIES)) {
    const [whole, genus, aside, epithet] = match;
    const name = `${genus} ${epithet}`;
    const now = currentName(genus!, aside, epithet!, plain.slice(match.index + whole.length));
    // "Rigidipenna inexpectata (originally Podargus inexpectatus …)": the original combination
    // of the species before it.
    const original = plain
      .slice(0, match.index)
      .match(/(\p{Lu}\p{Ll}+\s+\p{Ll}[\p{Ll}-]+)\s+\((?:originally|formerly)\s+$/u)?.[1];
    if (JOINING.has(epithet!) || found.has(name)) continue;
    if (specified.has(name.toLowerCase()) || specified.has(now.toLowerCase())) continue;
    if (original && specified.has(original.toLowerCase())) continue;
    // Only names followed by an authority with a year: "Antilope cervicapra (Linnaeus 1758)".
    const authority = authorityAfter(plain, name);
    if (!authority?.year) continue;
    const cited = `${authority.authors} ${authority.year}`;
    found.set(name, authority.parenthetical ? `(${cited})` : cited);
  }
  if (found.size) {
    missing.push(
      `  ${registration.number?.value} ${registration.name.spelling}: ${[...found].map(([name, authority]) => `${name} ${authority}`).join("; ")}`,
    );
  }
}
console.log(
  `\nSpecies named with an authority in public records' definitions but not among their specifiers (${missing.length} records):`,
);
for (const line of missing) console.log(line);

// Species a public record's definition spells slightly differently from its specifiers: a typo in
// one or the other, usually from when the record was entered.
// Spellings checked against the publication and kept as published: "number written".
const AS_PUBLISHED = new Set([
  // The definition has "northopi" as published; the specifier has the correct "northropi".
  "1180 Quetzalcoatlus northopi",
]);
const misspelled: string[] = [];
for (const { registration } of source.records) {
  if (registration.status !== "published" && registration.status !== "registered") continue;
  if (registration.kind !== "name") continue;
  const species = registration.definition.specifiers.flatMap((s) =>
    s.kind === "species" ? [s.name] : [],
  );
  const pairs = misspelledSpecies(registration.definition.text, species).filter(
    ([written]) => !AS_PUBLISHED.has(`${registration.number?.value} ${written}`),
  );
  if (pairs.length) {
    misspelled.push(
      `  ${registration.number?.value} ${registration.name.spelling}: ${pairs.map(([written, specifier]) => `${written} (specifier: ${specifier})`).join("; ")}`,
    );
  }
}
console.log(
  `\nSpecies spelled differently in public records' definitions and specifiers (${misspelled.length} records):`,
);
for (const line of misspelled) console.log(line);
