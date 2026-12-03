/**
 * Converts the interim snapshot (apps/phyloregnum/data/snapshot.json) into the RegNum data model
 * (packages/regnum-schema), and reports what the validator finds:
 *
 *   yarn workspace @ispn/migrate regnum:check
 *
 * A rehearsal for the importer of FLMNH's export: it shows where the model fits the existing
 * records and what they lack. The snapshot is only what the old site shows publicly, so missing
 * author emails and incomplete specifiers are expected here.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import type {
  Definition,
  DefinitionType,
  NameRegistration,
  PersonName,
  Publication,
  RankBasedCode,
  ReferencePhylogeny,
  Specifier,
} from "../../../packages/regnum-schema/src/model.ts";
import type {
  SnapshotCitation,
  SnapshotFile,
  SnapshotPerson,
  SnapshotRecord,
  SnapshotSpecifier,
} from "../../../packages/regnum-schema/src/snapshot.ts";
import { checkRegistration, type Issue } from "../../../packages/regnum-schema/src/validate.ts";

const ROOT = path.join(import.meta.dirname, "../../..");

const DEFINITION_TYPES: Record<string, DefinitionType> = {
  "Minimum Clade - Standard": "minimum-clade",
  "Maximum Clade - Standard": "maximum-clade",
  "Apomorphy Based - Standard": "apomorphy-based",
  "Minimum Crown Clade": "minimum-crown-clade",
  "Maximum Crown Clade": "maximum-crown-clade",
  "Apomorphy Modified Crown Clade": "apomorphy-modified-crown-clade",
  "Maximum Total Clade": "maximum-total-clade",
  "Crown Based - Total Clade": "crown-based-total-clade",
  "Minimum Clade - Directly Specified Ancestor": "directly-specified-ancestor",
};

/** The old site still uses the botanical code's former name. */
const CODES: Record<string, RankBasedCode> = { ICZN: "ICZN", ICBN: "ICNafp", ICNafp: "ICNafp" };

const personName = (p: SnapshotPerson): PersonName => ({
  family: p.family,
  ...(p.given ? { given: p.given } : {}),
});

function publication(c: SnapshotCitation): Publication {
  const chapter = c.type === "Book section";
  // "1871a": a year and a letter telling apart works of the same authors and year.
  const date = {
    ...(/^\d{4}[a-z]?$/.test(c.year ?? "") ? { date: c.year!.slice(0, 4) } : {}),
    ...(/^\d{4}[a-z]$/.test(c.year ?? "") ? { yearSuffix: c.year!.slice(4) } : {}),
  };
  // Without a title, only the old site's formatted text is usable; it includes the authors.
  if (!c.title && !c.sectionTitle) {
    return {
      type: "other",
      authors: [],
      ...date,
      title: c.summary,
      ...(c.doi ? { doi: c.doi } : {}),
      ...(c.url ? { url: c.url } : {}),
    };
  }
  return {
    type:
      c.type === "Journal" ? "article" : chapter ? "chapter" : c.type === "Book" ? "book" : "other",
    authors: (c.authors ?? []).map(personName),
    ...date,
    title: (chapter ? (c.sectionTitle ?? c.title) : (c.title ?? c.sectionTitle))!,
    ...(chapter && c.title ? { bookTitle: c.title } : {}),
    ...(c.editors?.length ? { editors: c.editors.map(personName) } : {}),
    ...(c.journal ? { journal: c.journal } : {}),
    ...(c.volume ? { volume: c.volume } : {}),
    ...(c.issue ? { issue: c.issue } : {}),
    ...(c.pages ? { pages: c.pages } : {}),
    ...(c.edition ? { edition: c.edition } : {}),
    ...(c.publisher ? { publisher: c.publisher } : {}),
    ...(c.city ? { place: c.city } : {}),
    ...(c.doi ? { doi: c.doi } : {}),
    ...(c.url ? { url: c.url } : {}),
  };
}

/** A species name's authors, by family name: "Linnaeus", "Smith & Jones", "Smith, Jones & Lee". */
function authority(people: SnapshotPerson[]): string {
  const names = people.map((p) => p.family);
  return names.length > 1 ? `${names.slice(0, -1).join(", ")} & ${names.at(-1)}` : (names[0] ?? "");
}

/**
 * The old site's specifier rows. An apomorphy row names both the character and the species that
 * has it ("Seeds" in Magnolia tripetala); under Art. 11.1 those are two specifiers.
 */
function specifiers(s: SnapshotSpecifier): Specifier[] {
  const role = s.kind?.startsWith("external") ? "external" : "internal";
  const extant = /extant/.test(s.kind ?? "")
    ? true
    : /extinct/.test(s.kind ?? "")
      ? false
      : undefined;
  const links = (s.links ?? []).map((l) => ({
    source: (l.source === "NCBI" ? "ncbi" : l.source === "uBio" ? "ubio" : "other") as
      "ncbi" | "ubio" | "other",
    ...(l.id ? { id: l.id } : {}),
    ...(l.url ? { url: l.url } : {}),
  }));
  const species: Specifier[] = s.name
    ? [
        {
          kind: "species",
          name: s.name,
          authors: authority(s.authors ?? []),
          year: s.year ?? "",
          ...(CODES[s.code ?? ""] ? { code: CODES[s.code ?? ""] } : {}),
          role,
          ...(extant === undefined ? {} : { extant }),
          links,
        },
      ]
    : [];
  if (s.type === "apomorphy") {
    return [
      {
        kind: "apomorphy",
        ...(s.characterName ? { name: s.characterName } : {}),
        description: s.characterDescription ?? s.characterName ?? "",
        role: "internal",
        links: [],
      },
      ...species.map((sp) => ({ ...sp, role: "internal" as const })),
    ];
  }
  return species;
}

/** The old site's primary phylogeny first, then its additional ones: the first is primary. */
function referencePhylogenies(r: SnapshotRecord): ReferencePhylogeny[] {
  return [r.primaryPhylogeny, ...(r.additionalPhylogenies ?? [])]
    .filter((p) => p !== undefined)
    .map((p) => ({
      publication: {
        type: "other",
        authors: [],
        title: p.citation,
        ...(p.doi ? { doi: p.doi } : {}),
      },
      ...(p.figure ? { figure: p.figure } : {}),
    }));
}

/** Whether the record's protologue was cited as not yet published ("Submitted", "In press"). */
export function unpublished(r: SnapshotRecord): boolean {
  return /^(submitted|in press|accepted)$/i.test(r.citation?.year?.trim() ?? "");
}

export function toRegistration(r: SnapshotRecord): NameRegistration {
  const crown = r.specifiers?.find((s) => s.crown)?.crown;
  const definition: Definition = {
    type: DEFINITION_TYPES[r.definitionType ?? ""] ?? "ad-hoc",
    ...(r.definitionType && !DEFINITION_TYPES[r.definitionType]
      ? { typeDescription: r.definitionType }
      : {}),
    text: r.definition ?? "",
    ...(r.qualifyingClause ? { qualifyingClause: r.qualifyingClause } : {}),
    specifiers: (r.specifiers ?? []).filter((s) => !s.crown).flatMap(specifiers),
    ...(crown ? { crownClade: { id: "", ...(crown.number ? { number: crown.number } : {}) } } : {}),
    referencePhylogenies: referencePhylogenies(r),
  };
  const pre = r.preexisting;
  return {
    kind: "name",
    id: r.uuid ?? "",
    // Shown publicly on the old site, but some protologues were only "Submitted" when entered:
    // those are registered, not yet published (Art. 8.1).
    number: { value: r.number, permanent: !unpublished(r) },
    status: unpublished(r) ? "registered" : "published",
    history: [],
    name:
      r.status === "new" || !pre
        ? { type: "new", spelling: r.name }
        : {
            type: "converted",
            spelling: r.name,
            preexisting: {
              spelling: r.name,
              authors: (pre.authors ?? []).map(personName),
              publication: pre.citation
                ? publication(pre.citation)
                : { type: "other", authors: [], title: "" },
              ...(pre.code === "None"
                ? { code: "none" as const }
                : CODES[pre.code ?? ""]
                  ? { code: CODES[pre.code ?? ""] }
                  : {}),
              links: [],
            },
          },
    definition,
    // The old site shows no contact details, so every email is missing here.
    definitionalAuthors: (r.authors ?? []).map((a) => ({ ...personName(a), email: "" })),
    ...(r.citation ? { publication: publication(r.citation) } : {}),
    ...(r.comments ? { authorComments: r.comments } : {}),
    annotations: [],
    submitterId: "",
    attachments: [],
  };
}

function main() {
  const snapshot: SnapshotFile = JSON.parse(
    readFileSync(path.join(ROOT, "apps/phyloregnum/data/snapshot.json"), "utf8"),
  );
  const byKind = new Map<string, { issue: Issue; records: number[] }>();
  let clean = 0;
  for (const record of snapshot.records) {
    // Through the schema as well as the rules, as data from outside would be.
    const { issues } = checkRegistration(toRegistration(record));
    if (!issues.length) clean++;
    for (const issue of issues) {
      const key = `${issue.severity} | ${issue.provision} | ${issue.message}`;
      const entry = byKind.get(key) ?? { issue, records: [] };
      if (!entry.records.includes(record.number)) entry.records.push(record.number);
      byKind.set(key, entry);
    }
  }
  console.log(`${snapshot.records.length} records; ${clean} with no issues.\n`);
  for (const [key, { records }] of [...byKind].sort(
    (a, b) => b[1].records.length - a[1].records.length,
  )) {
    console.log(`${String(records.length).padStart(4)}  ${key}`);
    console.log(`      e.g. ${records.slice(0, 8).join(", ")}`);
  }
}

if (import.meta.url === `file://${process.argv[1]}`) main();
