import {
  db,
  loadPublicEmendations,
  loadPublicRegistrations,
  type PublicEmendation,
  type PublicRegistration,
} from "@ispn/regnum-db";
import type {
  Definition,
  DefinitionType,
  NameRegistration,
  PersonName,
  PreexistingName,
  Publication,
} from "@ispn/regnum-schema";
import { abbreviate } from "./abbreviate";

/**
 * The public records, from the RegNum database (packages/regnum-db). Pages use only these
 * functions and the record helpers below.
 *
 * Every public registration is loaded at once (a few queries, about 150 ms for the 752 imported
 * ones) and kept for a minute, so building or regenerating many pages reuses one load. Pages
 * regenerate in the background (see `revalidate` on each), so changes appear within the hour.
 */

export interface RegNumRecord {
  /** The registration number (Art. 8.1). */
  number: number;
  /** The clade name, e.g. "Acrodonta". */
  name: string;
  registration: PublicRegistration;
  /** Its definition's public emendations, by registration number (Arts. 15.8–15.14). */
  emendations: PublicEmendation[];
}

const TTL = 60_000;

interface Loaded {
  /** Alphabetically by name. */
  records: RegNumRecord[];
  byNumber: Map<number, RegNumRecord>;
  byId: Map<string, RegNumRecord>;
}

let cache: { at: number; loaded: Promise<Loaded> } | undefined;

async function load(): Promise<Loaded> {
  const [registrations, emendations] = await Promise.all([
    loadPublicRegistrations(db()),
    loadPublicEmendations(db()),
  ]);
  const records = registrations
    .map((registration) => ({
      number: registration.number.value,
      name: registration.name.spelling,
      registration,
      emendations: emendations.filter((e) => e.emends.id === registration.id),
    }))
    .sort((a, b) => a.name.localeCompare(b.name, "en") || a.number - b.number);
  return {
    records,
    byNumber: new Map(records.map((record) => [record.number, record])),
    byId: new Map(records.map((record) => [record.registration.id, record])),
  };
}

function loaded(): Promise<Loaded> {
  if (!cache || Date.now() - cache.at > TTL) {
    const entry = { at: Date.now(), loaded: load() };
    // Don't keep a failed load: the next request tries again.
    entry.loaded.catch(() => {
      if (cache === entry) cache = undefined;
    });
    cache = entry;
  }
  return cache.loaded;
}

/** Forgets the records loaded, so the next request reads the database: after a review action. */
export function forgetRecords(): void {
  cache = undefined;
}

/** Every public record, alphabetically by name. */
export async function listRecords(): Promise<RegNumRecord[]> {
  return (await loaded()).records;
}

export async function findRecord(number: number): Promise<RegNumRecord | undefined> {
  return (await loaded()).byNumber.get(number);
}

/** A record by its registration's id, for references between registrations. */
export async function findRecordById(id: string): Promise<RegNumRecord | undefined> {
  return id ? (await loaded()).byId.get(id) : undefined;
}

/**
 * The definition's abbreviated form (Note 9.4.1): as its authors wrote it for an ad hoc definition,
 * otherwise from its type and specifiers, citing species by name alone.
 */
export async function abbreviatedDefinition(record: RegNumRecord): Promise<string | undefined> {
  const { definition } = record.registration;
  if (definition.type === "ad-hoc") return definition.abbreviated;
  const { crownClade } = definition;
  const crown = crownClade
    ? ((await findRecordById(crownClade.id)) ??
      (crownClade.number ? await findRecord(crownClade.number) : undefined))
    : undefined;
  return abbreviate(definition, crown?.name, { authorities: false }) ?? definition.abbreviated;
}

/** The initial letter a name is listed under: "A" for Acrodonta and Apo-Chiroptera. */
export function initialOf(name: string): string {
  return name[0]!.toUpperCase();
}

/** The letters A–Z, with the records listed under each, alphabetically. */
export async function recordsByInitial(): Promise<{ letter: string; records: RegNumRecord[] }[]> {
  const records = await listRecords();
  return Array.from("ABCDEFGHIJKLMNOPQRSTUVWXYZ", (letter) => ({
    letter,
    records: records.filter((record) => initialOf(record.name) === letter),
  }));
}

/** Whether the name is registered but not yet published: its number is temporary (Art. 8.1). */
export function isUnpublished(record: RegNumRecord): boolean {
  return record.registration.status === "registered";
}

/** A record's page: /names/4/Acrodonta. The number identifies it; the name is for readers. */
export function recordPath(record: Pick<RegNumRecord, "number" | "name">): string {
  return `/names/${record.number}/${encodeURIComponent(record.name)}`;
}

// ── Formatting ─────────────────────────────────────────────────────────────────────────────

export const NAME_TYPES = {
  new: "New clade name",
  converted: "Converted clade name",
  replacement: "Replacement name",
} as const;

/** Definition types as the Code names them (Arts. 9.5–9.10). */
const DEFINITION_TYPES: Record<DefinitionType, string> = {
  "minimum-clade": "Minimum-clade",
  "maximum-clade": "Maximum-clade",
  "apomorphy-based": "Apomorphy-based",
  "minimum-crown-clade": "Minimum-crown-clade",
  "maximum-crown-clade": "Maximum-crown-clade",
  "apomorphy-modified-crown-clade": "Apomorphy-modified crown-clade",
  "maximum-total-clade": "Maximum-total-clade",
  "crown-based-total-clade": "Crown-based total-clade",
  "directly-specified-ancestor": "Directly specified ancestor",
  "ad-hoc": "Other",
};

/** "Minimum-crown-clade"; for an ad hoc definition, the kind its authors give. */
export function definitionTypeName(definition: Definition): string {
  const { type, typeDescription } = definition;
  return type === "ad-hoc" && typeDescription ? typeDescription : DEFINITION_TYPES[type];
}

/** The record's definition type, as definitionTypeName gives it. */
export function definitionTypeLabel(record: RegNumRecord): string {
  return definitionTypeName(record.registration.definition);
}

/**
 * Given names as initials, as names are cited: "James A." and "J.A." become "J. A.", and
 * "Jean-Claude" and "Z.-Y." become "J.-C." and "Z.-Y.". The records spell initials
 * inconsistently. A period before a hyphen stays inside its part, so "Z.-Y." isn't split.
 */
export function initials(given: string): string {
  return given
    .split(/\s+|\.(?!-)/)
    .filter(Boolean)
    .map((part) =>
      part
        .split("-")
        .map((piece) => (piece[0] ? `${piece[0].toUpperCase()}.` : ""))
        .join("-"),
    )
    .join(" ");
}

/** How people are named in citations. */
export interface NameOptions {
  /** Whether to give their initials, as the Code cites names; off for short citations. Default on. */
  given?: boolean;
}

/** "J. A. Schulte, II", or "Schulte, II" without given names. */
export function personName(person: PersonName, { given = true }: NameOptions = {}): string {
  const name = given && person.given ? `${initials(person.given)} ${person.family}` : person.family;
  return person.suffix ? `${name}, ${person.suffix}` : name;
}

/** "J. A. Schulte, II, K. de Queiroz & O. Torres-Carvajal" */
export function peopleNames(people: PersonName[] = [], options?: NameOptions): string {
  const names = people.map((person) => personName(person, options));
  return names.length > 1 ? `${names.slice(0, -1).join(", ")} & ${names.at(-1)}` : (names[0] ?? "");
}

/** A publication's year, with its letter if it has one: "1871a". */
export function yearOf(publication: Publication | undefined): string | undefined {
  const year = publication?.date?.slice(0, 4);
  return year && `${year}${publication?.yearSuffix ?? ""}`;
}

const words = (...parts: (string | undefined)[]) => parts.filter(Boolean).join(" ");

/** A preexisting name's authorship: any parenthetical author, its authors, and its year. */
function preexistingAuthorship(preexisting: PreexistingName, options?: NameOptions): string {
  const { parenthetical } = preexisting;
  const based =
    parenthetical && words(peopleNames(parenthetical.authors, options), parenthetical.year);
  return words(
    based && `(${based})`,
    peopleNames(preexisting.authors, options),
    yearOf(preexisting.publication),
  );
}

/**
 * A preexisting name as originally spelled, with its authorship: "_Panbiota_ J. Wagner 2004",
 * "_Macrocarpium_ (Spach) Nakai 1909".
 */
export function preexistingNameString(preexisting: PreexistingName, options?: NameOptions): string {
  return words(`_${preexisting.spelling}_`, preexistingAuthorship(preexisting, options));
}

/**
 * The name with its authorship and status, as the Code cites names (Arts. 19, 20): a new name
 * with its authors and the year of its protologue, "_Pan-Caniformia_ M. Wolsan, J. J. Flynn &
 * A. R. Wyss 2020, new clade name"; a converted name with the preexisting name's authors and
 * year, then its definitional authors and the year of the converting work in brackets,
 * "_Acrodonta_ W. Martin 1838 [J. A. Schulte, II, K. de Queiroz & O. Torres-Carvajal 2020],
 * converted clade name" (Art. 19.2), any parenthetical author first: "_Macrocarpium_ (Spach)
 * Nakai 1909 […]".
 */
export function nameString(
  record: { registration: NameRegistration },
  options?: NameOptions,
): string {
  const { name, definitionalAuthors, publication } = record.registration;
  switch (name.type) {
    case "converted": {
      const preexisting = words(
        preexistingAuthorship(name.preexisting, options),
        // As originally spelled, if not as converted: "J. Wagner 2004 (as _Panbiota_)".
        name.preexisting.spelling !== name.spelling
          ? `(as _${name.preexisting.spelling}_)`
          : undefined,
      );
      const converting = words(peopleNames(definitionalAuthors, options), yearOf(publication));
      const bracketed = converting ? `[${converting}]` : "";
      return `${words(`_${name.spelling}_`, preexisting, bracketed)}, converted clade name.`;
    }
    case "replacement":
      return `${words(`_${name.spelling}_`, peopleNames(name.nominalAuthors, options), yearOf(publication))}, replacement name.`;
    case "new":
      return `${words(`_${name.spelling}_`, peopleNames(definitionalAuthors, options), yearOf(publication))}, new clade name.`;
  }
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
