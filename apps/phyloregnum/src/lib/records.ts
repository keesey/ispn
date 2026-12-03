import type { SnapshotFile, SnapshotPerson, SnapshotRecord } from "@ispn/regnum-schema";
import snapshot from "../../data/snapshot.json";

/**
 * Published records. For now these come from the interim snapshot of the current site
 * (data/snapshot.json, made by tools/migrate); later from the database. Pages use only these
 * functions, so the source can change underneath them.
 */
const records = (snapshot as SnapshotFile).records;
const byNumber = new Map(records.map((record) => [record.number, record]));

export type RegNumRecord = SnapshotRecord;

/** Every published record, alphabetically by name. */
export function listRecords(): RegNumRecord[] {
  return [...records].sort((a, b) => a.name.localeCompare(b.name, "en"));
}

export function findRecord(number: number): RegNumRecord | undefined {
  return byNumber.get(number);
}

/** A record's page: /names/4/Acrodonta. The number identifies it; the name is for readers. */
export function recordPath(record: Pick<RegNumRecord, "number" | "name">): string {
  return `/names/${record.number}/${encodeURIComponent(record.name)}`;
}

/** "J. A. Schulte, II" */
export function personName(person: SnapshotPerson): string {
  return person.given ? `${person.given} ${person.family}` : person.family;
}

/** "J. A. Schulte, II, K. de Queiroz & O. Torres-Carvajal" */
export function peopleNames(people: SnapshotPerson[] = []): string {
  const names = people.map(personName);
  return names.length > 1 ? `${names.slice(0, -1).join(", ")} & ${names.at(-1)}` : (names[0] ?? "");
}

/** Plain text from inline Markdown, for metadata. */
export function plainText(markdown: string): string {
  return markdown
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/(^|[^\\\w])_([^_]+)_/g, "$1$2")
    .replace(/\\([_*])/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}
