/**
 * Turns the records saved by regnum-fetch into the RegNum snapshot that apps/phyloregnum builds
 * its record pages from, until FLMNH supplies a database export:
 *
 *   yarn workspace @ispn/migrate regnum:parse
 *
 * Writes apps/phyloregnum/data/snapshot.json. Lossy where the old site's public view is: it
 * shows only one specifier per record, and drops italics from definitions. Fields this script
 * doesn't recognize are kept under `extra`, so nothing shown publicly is lost.
 */
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import type {
  SnapshotCitation,
  SnapshotLink,
  SnapshotPerson,
  SnapshotPhylogeny,
  SnapshotRecord,
  SnapshotSpecifier,
} from "../../../packages/regnum-schema/src/snapshot.ts";
import { readRawRecord, type RawAccordion, type RawValue } from "./regnum-raw.ts";

const ROOT = path.join(import.meta.dirname, "../../..");
const CACHE = path.join(ROOT, "tools/migrate/.cache/regnum/records");
const OUTPUT = path.join(ROOT, "apps/phyloregnum/data/snapshot.json");

const str = (value: RawValue | undefined): string | undefined =>
  typeof value === "string" && value.trim() ? value.trim() : undefined;
const list = (value: RawValue | undefined): string[] =>
  Array.isArray(value)
    ? value.filter((v): v is string => typeof v === "string")
    : str(value)
      ? [str(value)!]
      : [];
const accordions = (value: RawValue | undefined): RawAccordion[] =>
  Array.isArray(value) ? value.filter((v): v is RawAccordion => typeof v === "object") : [];

/** "Schulte, II. J. A." → family "Schulte, II", given "J. A.": the old site's "Family. Given". */
export function person(entry: string): SnapshotPerson {
  const match = /^(.+?)\.\s+(.*)$/.exec(entry.trim());
  // A family name alone keeps the separator's period: "Linnaeus."
  if (!match) return { family: entry.trim().replace(/\.$/, "") };
  const given = match[2]!.trim();
  return given ? { family: match[1]!.trim(), given } : { family: match[1]!.trim() };
}

/** Takes the fields a reader knows out of `fields`, so the rest can go in `extra`. */
function taker(fields: Record<string, RawValue>) {
  const rest = { ...fields };
  const take = (key: string) => {
    const value = rest[key];
    delete rest[key];
    return value;
  };
  const extra = () => {
    const kept = Object.fromEntries(
      Object.entries(rest).filter(([, v]) => (Array.isArray(v) ? v.length : String(v).trim())),
    );
    return Object.keys(kept).length ? { extra: kept } : {};
  };
  return { take, extra };
}

function doiOf(...texts: (string | undefined)[]): string | undefined {
  for (const t of texts) {
    const match = t && /\b(10\.\d{4,9}\/[^\s"<>()\]]+[^\s"<>().,;\]])/.exec(t);
    if (match) return match[1];
  }
  return undefined;
}

function citation(item: RawAccordion): SnapshotCitation {
  const { take, extra } = taker(item.fields);
  const doi = str(take("Doi")) ?? str(take("DOI"));
  const result: SnapshotCitation = {
    summary: item.summary,
    type: str(take("Citation type")),
    title: str(take("Title")),
    sectionTitle: str(take("Section title")),
    authors: list(take("Authors")).map(person),
    editors: list(take("Editors")).map(person),
    journal: str(take("Journal")) ?? str(take("Journal title")),
    publisher: str(take("Publisher")),
    city: str(take("City")),
    year: str(take("Year")),
    volume: str(take("Volume")),
    issue: str(take("Issue")) ?? str(take("Number")),
    pages: str(take("Pages")),
    edition: str(take("Edition")),
    seriesEditors: list(take("Series editors")).map(person),
    doi: doi ? (doiOf(doi) ?? doi) : doiOf(item.summary),
    url: str(take("Url")) ?? str(take("URL")),
    ...extra(),
  };
  return prune(result);
}

/** "[9707](http://www.ncbi.nlm.nih.gov/…)" or a bare URL. */
function link(source: string, value: RawValue | undefined): SnapshotLink | undefined {
  const text = str(value);
  if (!text) return undefined;
  const match = /^\[([^\]]*)\]\(([^)]+)\)$/.exec(text);
  if (match) return prune({ source, id: match[1] || undefined, url: match[2] });
  return /^https?:\/\//.test(text) ? { source, url: text } : { source, id: text };
}

function specifier(item: RawAccordion): SnapshotSpecifier {
  const { take, extra } = taker(item.fields);
  take("Specifier crown"); // "Angiospermae |regnum\_id=11": the name and link below say the same.
  const crownName = str(take("Specifier crown name"));
  const crownNumber = /\/submissions\/(\d+)/.exec(str(take("Specifier crown link")) ?? "")?.[1];
  const links = [
    link("NCBI", take("Ncbi")),
    link("uBio", take("Ubio")),
    link("Web", take("Specifier url")),
  ].filter((l): l is SnapshotLink => !!l);
  return prune({
    type: str(take("Specifier type")),
    kind: str(take("Specifier kind")),
    name: str(take("Specifier name")),
    authors: list(take("Authors")).map(person),
    year: str(take("Specifier year")),
    code: str(take("Specifier code")),
    collectors: str(take("Collectors")),
    characterName: str(take("Specifier character name")),
    characterDescription: str(take("Specifier character description")),
    crown: crownName
      ? prune({ name: crownName, number: crownNumber ? Number(crownNumber) : undefined })
      : undefined,
    links,
    ...extra(),
  });
}

function phylogeny(item: RawAccordion): SnapshotPhylogeny {
  const citationText = (item.body ?? item.summary).trim();
  const figure = /^Figure (?:number )?(\S+?)\s+in\b/i.exec(citationText)?.[1];
  return prune({
    title: item.summary,
    citation: citationText,
    figure,
    doi: doiOf(citationText),
  });
}

/** The old site shows "_No comments_" when there are none: null, so pages leave the section out. */
function comments(text: string | undefined): string | null {
  return !text || /^_?no comments\.?_?$/i.test(text) ? null : text;
}

/** Leaves out undefined values and empty lists. */
function prune<T extends object>(value: T): T {
  return Object.fromEntries(
    Object.entries(value).filter(([, v]) => v !== undefined && !(Array.isArray(v) && !v.length)),
  ) as T;
}

function record(html: string, file: string): SnapshotRecord {
  const raw = readRawRecord(html);
  const { take, extra } = taker(raw.fields);
  const number = Number(str(take("Registration Number")));
  if (!Number.isInteger(number)) throw new Error(`${file}: no registration number`);
  const nameString = str(take("Name String")) ?? raw.name;
  const preexisting = str(take("Pre-existing name"));
  const preCode = str(take("Pre-existing Code"));
  const preAuthors = list(take("Pre-existing Author(s)")).map(person);
  const preCitation = accordions(take("Pre-existing Citation"))[0];
  const definition = taker(raw.definition);
  const status = /\bnew clade name\.?$/.test(nameString)
    ? "new"
    : /\bconverted clade name\.?$/.test(nameString)
      ? "converted"
      : undefined;

  return prune({
    number,
    uuid: str(take("RegNum UUID")),
    name: raw.name.trim(),
    nameString,
    status,
    authors: list(take("Author(s)")).map(person),
    citation: accordions(take("Definitional Citation")).map(citation)[0],
    preexisting:
      preexisting === "yes" || preCode || preAuthors.length || preCitation
        ? prune({
            code: preCode,
            authors: preAuthors,
            citation: preCitation && citation(preCitation),
          })
        : undefined,
    comments: comments(str(take("Comments"))),
    definitionType: str(take("Definition Type")),
    specifiers: accordions(take("Specifiers")).map(specifier),
    definition: str(definition.take("Verbatim Definition")),
    qualifyingClause: str(definition.take("Qualifying Clause")),
    primaryPhylogeny: accordions(definition.take("Primary Reference Phylogeny")).map(phylogeny)[0],
    additionalPhylogenies: accordions(definition.take("Additional Reference Phylogenies")).map(
      phylogeny,
    ),
    ...extra(),
    ...(definition.extra().extra ? { extraDefinition: definition.extra().extra } : {}),
  } as SnapshotRecord);
}

const records = readdirSync(CACHE)
  .filter((file) => file.endsWith(".html"))
  .map((file) => record(readFileSync(path.join(CACHE, file), "utf8"), file))
  .sort((a, b) => a.number - b.number);

writeFileSync(
  OUTPUT,
  `${JSON.stringify({ source: "https://www.phyloregnum.org", records }, null, 2)}\n`,
);
console.log(`Wrote ${records.length} records to ${path.relative(ROOT, OUTPUT)}`);
