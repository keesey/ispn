/**
 * What the database holds beyond what RegNum's records say: the records in taxonomic databases
 * that names and species specifiers are linked to (by regnum:taxa or by hand), and whether
 * species specifiers are extant. regnum:import empties the database, so for public records
 * (registered and published) these are kept in the repository, where it reads them back:
 *
 * - data/regnum-taxa-links.tsv: a converted name's preexisting name's records (no position), or a
 *   species specifier's.
 * - data/regnum-taxa-extant.tsv: species specifiers marked extant or extinct.
 *
 * Records are keyed by registration number, which a public record keeps; a specifier by its
 * position, with its species name to check that it is still the same species. Unpublished
 * records stay out, as they are private: after an import, rerun regnum:taxa --apply --extant,
 * which asks the databases again only about what its cache lacks.
 */
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { type createDb, PUBLIC_STATUSES, tables as t } from "@ispn/regnum-db";
import { and, eq, isNotNull } from "drizzle-orm";
import type { Registration } from "../../../packages/regnum-schema/src/model.ts";

type Db = ReturnType<typeof createDb>;

const DATA = path.join(import.meta.dirname, "../data");
export const LINKS_FILE = path.join(DATA, "regnum-taxa-links.tsv");
export const EXTANT_FILE = path.join(DATA, "regnum-taxa-extant.tsv");

/** A converted name's preexisting name's record (no position), or a species specifier's. */
export interface Link {
  number: number;
  position?: number;
  /** The clade name's spelling, or the species name. */
  name: string;
  database: string;
  namespace: string;
  record: string;
}

/** A species specifier marked extant or extinct. */
export interface Mark {
  number: number;
  position: number;
  name: string;
  extant: boolean;
}

/** Links and marks, with the status of each registration they are on. */
export interface Held {
  links: Link[];
  marks: Mark[];
  status: Map<number, string>;
}

const isPublic = (status: string | undefined) =>
  (PUBLIC_STATUSES as readonly string[]).includes(status ?? "");

/** Every link and mark in the database. */
export async function loadHeld(db: Db): Promise<Held> {
  const [names, specifiers, marks, statuses] = await Promise.all([
    db
      .select({
        number: t.registrations.number,
        name: t.names.spelling,
        database: t.taxonomicDatabases.abbreviation,
        namespace: t.taxonomicNamespaces.name,
        record: t.nameTaxonomicRecords.externalId,
      })
      .from(t.nameTaxonomicRecords)
      .innerJoin(t.names, eq(t.names.registrationId, t.nameTaxonomicRecords.registrationId))
      .innerJoin(t.registrations, eq(t.registrations.id, t.names.registrationId))
      .innerJoin(
        t.taxonomicNamespaces,
        eq(t.taxonomicNamespaces.id, t.nameTaxonomicRecords.namespaceId),
      )
      .innerJoin(
        t.taxonomicDatabases,
        eq(t.taxonomicDatabases.id, t.taxonomicNamespaces.databaseId),
      ),
    db
      .select({
        number: t.registrations.number,
        position: t.specifiers.position,
        name: t.specifiers.speciesName,
        database: t.taxonomicDatabases.abbreviation,
        namespace: t.taxonomicNamespaces.name,
        record: t.specifierTaxonomicRecords.externalId,
      })
      .from(t.specifierTaxonomicRecords)
      .innerJoin(t.specifiers, eq(t.specifiers.id, t.specifierTaxonomicRecords.specifierId))
      .innerJoin(t.registrations, eq(t.registrations.id, t.specifiers.registrationId))
      .innerJoin(
        t.taxonomicNamespaces,
        eq(t.taxonomicNamespaces.id, t.specifierTaxonomicRecords.namespaceId),
      )
      .innerJoin(
        t.taxonomicDatabases,
        eq(t.taxonomicDatabases.id, t.taxonomicNamespaces.databaseId),
      ),
    db
      .select({
        number: t.registrations.number,
        position: t.specifiers.position,
        name: t.specifiers.speciesName,
        extant: t.specifiers.extant,
      })
      .from(t.specifiers)
      .innerJoin(t.registrations, eq(t.registrations.id, t.specifiers.registrationId))
      .where(and(eq(t.specifiers.kind, "species"), isNotNull(t.specifiers.extant))),
    db
      .select({ number: t.registrations.number, status: t.registrations.status })
      .from(t.registrations),
  ]);
  return {
    links: [
      ...names.map((l) => ({ ...l, number: l.number! })),
      ...specifiers.map((l) => ({ ...l, number: l.number!, name: l.name ?? "" })),
    ].sort(compare),
    marks: marks
      .map((m) => ({ ...m, number: m.number!, name: m.name ?? "", extant: m.extant! }))
      .sort(compare),
    status: new Map(statuses.map((s) => [s.number!, s.status])),
  };
}

function compare(
  a: { number: number; position?: number; database?: string; namespace?: string },
  b: typeof a,
) {
  return (
    a.number - b.number ||
    (a.position ?? -1) - (b.position ?? -1) ||
    (a.database ?? "").localeCompare(b.database ?? "") ||
    (a.namespace ?? "").localeCompare(b.namespace ?? "")
  );
}

const cell = (value: string | number | undefined) => String(value ?? "").replace(/[\t\n]/g, " ");
const tsv = (header: string[], rows: (string | number | undefined)[][]) =>
  [header, ...rows].map((row) => row.map(cell).join("\t")).join("\n") + "\n";

/** Writes the public records' links and marks to the repository. */
export async function saveHeld(db: Db): Promise<{ links: number; marks: number }> {
  const held = await loadHeld(db);
  const links = held.links.filter((l) => isPublic(held.status.get(l.number)));
  const marks = held.marks.filter((m) => isPublic(held.status.get(m.number)));
  writeFileSync(
    LINKS_FILE,
    tsv(
      ["number", "position", "name", "database", "namespace", "record"],
      links.map((l) => [l.number, l.position, l.name, l.database, l.namespace, l.record]),
    ),
  );
  writeFileSync(
    EXTANT_FILE,
    tsv(
      ["number", "position", "name", "extant"],
      marks.map((m) => [m.number, m.position, m.name, String(m.extant)]),
    ),
  );
  return { links: links.length, marks: marks.length };
}

function readTsv(file: string): Record<string, string>[] {
  const [header, ...lines] = readFileSync(file, "utf8").split("\n").filter(Boolean);
  const keys = header!.split("\t");
  return lines.map((line) => {
    const values = line.split("\t");
    return Object.fromEntries(keys.map((k, i) => [k, values[i] ?? ""]));
  });
}

/** The links and marks kept in the repository. */
export function readSaved(): { links: Link[]; marks: Mark[] } {
  return {
    links: readTsv(LINKS_FILE).map((r) => ({
      number: Number(r.number),
      ...(r.position ? { position: Number(r.position) } : {}),
      name: r.name!,
      database: r.database!,
      namespace: r.namespace!,
      record: r.record!,
    })),
    marks: readTsv(EXTANT_FILE).map((r) => ({
      number: Number(r.number),
      position: Number(r.position),
      name: r.name!,
      extant: r.extant === "true",
    })),
  };
}

/**
 * Puts the saved links and marks on the records about to be imported: a saved record replaces
 * the one in its namespace, if any; a saved mark, the specifier's. Returns what didn't fit: a
 * registration not imported, or a specifier that is now another species.
 */
export function applySaved(registrations: Registration[], saved = readSaved()): string[] {
  const byNumber = new Map(
    registrations.flatMap((r) => (r.number ? [[r.number.value, r] as const] : [])),
  );
  const problems: string[] = [];
  const species = (number: number, position: number, name: string) => {
    const s = byNumber.get(number)?.definition.specifiers[position];
    if (s?.kind === "species" && s.name === name) return s;
    problems.push(
      `#${number} specifier ${position + 1}: ${s?.kind === "species" ? s.name : "none"}, not ${name}`,
    );
    return undefined;
  };
  for (const l of saved.links) {
    const record = { database: l.database, namespace: l.namespace, id: l.record };
    const merge = (records: (typeof record)[] | undefined) => [
      ...(records ?? []).filter((r) => r.database !== l.database || r.namespace !== l.namespace),
      record,
    ];
    if (l.position === undefined) {
      const r = byNumber.get(l.number);
      if (r?.kind === "name" && r.name.type === "converted") {
        r.name.preexisting.taxonomicRecords = merge(r.name.preexisting.taxonomicRecords);
      } else {
        const what =
          r?.kind === "name" ? `${r.name.spelling} is not converted` : "no name imported";
        problems.push(`#${l.number}: ${what}`);
      }
    } else {
      const s = species(l.number, l.position, l.name);
      if (s) s.taxonomicRecords = merge(s.taxonomicRecords);
    }
  }
  for (const m of saved.marks) {
    const s = species(m.number, m.position, m.name);
    if (s) s.extant = m.extant;
  }
  return [...new Set(problems)];
}

/** The links and marks an import of these records would make. */
export function expected(registrations: Registration[]): Set<string> {
  const keys = new Set<string>();
  for (const r of registrations) {
    const number = r.number?.value;
    if (number === undefined) continue;
    if (r.kind === "name" && r.name.type === "converted") {
      for (const rec of r.name.preexisting.taxonomicRecords ?? []) {
        keys.add(linkKey({ number, ...rec, record: rec.id, name: "" }));
      }
    }
    r.definition.specifiers.forEach((s, position) => {
      if (s.kind !== "species") return;
      for (const rec of s.taxonomicRecords ?? []) {
        keys.add(linkKey({ number, position, ...rec, record: rec.id, name: "" }));
      }
      if (s.extant !== undefined) {
        keys.add(markKey({ number, position, extant: s.extant, name: "" }));
      }
    });
  }
  return keys;
}

export const linkKey = (l: Link) =>
  `${l.number}\u0000${l.position ?? ""}\u0000${l.database}\u0000${l.namespace}\u0000${l.record}`;
export const markKey = (m: Mark) => `${m.number}\u0000${m.position}\u0000extant=${m.extant}`;

/** Describes a link or mark for a person. */
export const describe = (x: Link | Mark) =>
  `#${x.number}${x.position === undefined ? "" : ` specifier ${x.position + 1}`} ${x.name}: ` +
  ("extant" in x ? (x.extant ? "extant" : "extinct") : `${x.database} ${x.namespace} ${x.record}`);

export { isPublic };
