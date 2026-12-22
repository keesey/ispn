/**
 * Corrections to the old RegNum database (data/regnum-corrections.yaml). See that file for the
 * format:
 *
 * - Column corrections replace a column of a submission before it is converted, so the
 *   importer's rules (restoring specifiers, italics) run on the corrected text.
 * - The rest change converted records, in the data model's terms, checked against its schema:
 *   additions, a specifier, the protologue's citation, a reference phylogeny, and a cited work
 *   wherever any record cites it.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { parse } from "yaml";
import { z } from "zod";
import {
  ApomorphySpecifier,
  PersonName,
  PreexistingName,
  Publication,
  PublishedPhylogeny,
  ReferencePhylogeny,
  SpeciesSpecifier,
  SpecimenSpecifier,
  type Registration,
} from "../../../packages/regnum-schema/src/model.ts";
import { recordsFromLinks } from "../../../packages/regnum-schema/src/links.ts";
import type { Row } from "./regnum-dump.ts";
import { italicizeSpecies, outsideItalics, speciesName } from "./regnum-legacy.ts";

interface ColumnCorrection {
  number: number;
  column: string;
  expect?: string | null;
  value: string;
  note?: string;
}

interface Addition {
  number: number;
  add: "referencePhylogeny" | "preexisting" | "apomorphyStatement" | "specifier";
  value: unknown;
  note?: string;
}

/**
 * Renames or otherwise corrects one species specifier, makes it a specimen (value with
 * kind: specimen), or removes it (value: null). An apomorphy specifier is corrected the same way,
 * by its name.
 */
interface SpecifierCorrection {
  number: number;
  /** The specifier's species name, or an apomorphy's name, as imported. */
  specifier: string;
  value: unknown;
  note?: string;
}

/** Corrects fields of the protologue's citation: { journal: …, issue: … }. */
interface ProtologueCorrection {
  number: number;
  protologue: unknown;
  note?: string;
}

/** Corrects one reference phylogeny of a record, by its position (1 for the first). */
interface ReferencePhylogenyCorrection {
  number: number;
  referencePhylogeny: number;
  /** What it has now, if given: skipped, and reported, if it no longer does. */
  expect?: { figure?: string; title?: string };
  /** Fields to change; a publication given replaces the cited work. Null removes it. */
  value: unknown;
  note?: string;
}

/** A form a work is cited in: its DOI or title, and any other fields the citation has. */
type CitationForm = { doi?: string; title?: string } & Record<string, unknown>;

/**
 * Corrects a cited work wherever any record cites it (protologue, preexisting name, reference
 * phylogeny, decision), matched by DOI or else by title. A field set to null is removed.
 */
interface CitationCorrection {
  /**
   * The work, by DOI or title, and any other fields a citation must have to be corrected; or a
   * list of these, for a work cited in several forms, correcting the citations that match any.
   */
  citation: CitationForm | CitationForm[];
  value: Record<string, unknown>;
  /** Only sets the fields a citation lacks, keeping any it has. */
  fill?: boolean;
  note?: string;
}

/**
 * Withdraws a submission the old database leaves returned to its submitter: one its submitter
 * restarted as a new submission, because the old site wouldn't let them edit a returned one. The
 * change is recorded in its history, on the date given, with the note as its comment.
 */
interface Withdrawal {
  number: number;
  status: "withdrawn";
  /** The status the old database has now: skipped, and reported, if it no longer does. */
  expect: "returned";
  /** When the correction was decided: the history event's date. */
  on: string;
  note: string;
}

/**
 * Takes a record the old database marks as published back to registered, with a temporary
 * number and no publication: a name registered for a work it never appeared in, so it isn't
 * established (Arts. 7.2, 8.1). The change is recorded in its history, on the date given.
 */
interface Unpublication {
  number: number;
  status: "registered";
  /** The status the old database has now: skipped, and reported, if it no longer does. */
  expect: "published";
  /** When the correction was decided: the history event's date. */
  on: string;
  note: string;
}

/**
 * Confirms the publication of a record the old database leaves registered, returned to its
 * submitter, or still awaiting review: the work it was registered for has appeared, so its number
 * becomes permanent (Art. 8.1). A record without a registration date is registered on the date
 * given. The change is recorded in its history, on that date.
 */
interface PublicationConfirmation {
  number: number;
  status: "published";
  /** The status the old database has now: skipped, and reported, if it no longer does. */
  expect: "registered" | "returned" | "submitted";
  /**
   * The history event's date: when the publication was confirmed, which may be backdated to
   * match other names from the same work.
   */
  on: string;
  /** The protologue: the work it was published in. */
  publication: unknown;
  note: string;
}

/**
 * Italicizes words in a record's comments that the importer can't tell are italic: names of taxa
 * that aren't registered, provisional names, Latin and Greek words. Each is italicized wherever
 * it stands as a whole word outside the existing italics; skipped, and reported, if it doesn't.
 */
interface CommentItalics {
  number: number;
  italicize: string[];
  note?: string;
}

type Correction =
  | CommentItalics
  | Unpublication
  | Withdrawal
  | PublicationConfirmation
  | ColumnCorrection
  | Addition
  | SpecifierCorrection
  | ProtologueCorrection
  | ReferencePhylogenyCorrection
  | CitationCorrection;

const SpecifierChange = SpeciesSpecifier.omit({ kind: true }).partial();

/** A species specifier recorded as a specimen: its role and links are kept unless given. */
const SpecimenChange = SpecimenSpecifier.partial({ role: true, links: true });
const ApomorphyChange = ApomorphySpecifier.omit({ kind: true }).partial();

/**
 * The preexisting name's publication, and its authors if they differ; or only its authors, its
 * parenthetical author, or the page it is on in the publication the record has; and its spelling
 * where it differs from the converted name's.
 */
const PreexistingAddition = z.union([
  z.object({
    spelling: z.string().optional(),
    authors: z.array(PersonName).optional(),
    parenthetical: PreexistingName.shape.parenthetical,
    publication: Publication,
  }),
  z
    .object({
      spelling: z.string().optional(),
      authors: z.array(PersonName).optional(),
      parenthetical: PreexistingName.shape.parenthetical,
      pages: z.string().optional(),
    })
    .refine(
      (v) => v.spelling || v.authors || v.parenthetical || v.pages,
      "Give a spelling, authors, a parenthetical author, pages or a publication.",
    ),
]);

const FILE = path.join(import.meta.dirname, "../data/regnum-corrections.yaml");

/** Compared ignoring runs of spaces and the ends, as the old forms saved them inconsistently. */
const normal = (text: string | null | undefined) => (text ?? "").replace(/\s+/g, " ").trim();

export interface Applied {
  applied: number;
  /** Corrections not applied, and why. */
  skipped: string[];
}

export function loadCorrections(file = FILE): Correction[] {
  return (parse(readFileSync(file, "utf8")) ?? []) as Correction[];
}

/** Applies the column corrections to the submissions, in place. */
export function correctColumns(submissions: Row[], corrections: Correction[], result: Applied) {
  const byId = new Map(submissions.map((row) => [row.id, row]));
  for (const c of corrections) {
    if (!("column" in c)) continue;
    const row = byId.get(String(c.number));
    const where = `${c.number} ${c.column}`;
    if (!row) {
      result.skipped.push(`${where}: no such submission`);
    } else if (!(c.column in row)) {
      result.skipped.push(`${where}: no such column`);
    } else if (normal(row[c.column]) !== normal(c.expect)) {
      result.skipped.push(`${where}: the old database now has ${JSON.stringify(row[c.column])}`);
    } else {
      row[c.column] = c.value;
      result.applied++;
    }
  }
}

/** The same reference: by DOI, or else by title; or the same URL or accession. */
function sameReference(a: ReferencePhylogeny, b: ReferencePhylogeny): boolean {
  const key = (p: ReferencePhylogeny) =>
    p.kind === "publication"
      ? (p.publication.doi?.toLowerCase() ?? normal(p.publication.title).toLowerCase())
      : p.kind === "url"
        ? p.url
        : `${p.repository} ${p.accession}`;
  return key(a) !== "" && key(a) === key(b);
}

/** Applies the additions to the converted registrations, in place. */
export function addToRecords(
  registrations: Registration[],
  corrections: Correction[],
  result: Applied,
) {
  const byNumber = new Map(registrations.map((r) => [r.number?.value, r]));
  for (const c of corrections) {
    if ("referencePhylogeny" in c) {
      const registration = byNumber.get(c.number);
      const where = `${c.number} reference phylogeny ${c.referencePhylogeny}`;
      const problem = registration
        ? correctReferencePhylogeny(registration, c)
        : "no such registration";
      if (problem) result.skipped.push(`${where}: ${problem}`);
      else result.applied++;
      continue;
    }
    if ("protologue" in c) {
      const registration = byNumber.get(c.number);
      const where = `${c.number} protologue`;
      const problem = registration ? correctProtologue(registration, c) : "no such registration";
      if (problem) result.skipped.push(`${where}: ${problem}`);
      else result.applied++;
      continue;
    }
    if ("status" in c) {
      const registration = byNumber.get(c.number);
      const where = `${c.number} status`;
      const problem = !registration
        ? "no such registration"
        : c.status === "published"
          ? publish(registration, c)
          : c.status === "withdrawn"
            ? withdraw(registration, c)
            : unpublish(registration, c);
      if (problem) result.skipped.push(`${where}: ${problem}`);
      else result.applied++;
      continue;
    }
    if ("specifier" in c) {
      const registration = byNumber.get(c.number);
      const where = `${c.number} specifier ${c.specifier}`;
      const problem = registration ? correctSpecifier(registration, c) : "no such registration";
      if (problem) result.skipped.push(`${where}: ${problem}`);
      else result.applied++;
      continue;
    }
    if (!("add" in c)) continue;
    const registration = byNumber.get(c.number);
    const where = `${c.number} add ${c.add}`;
    if (!registration) {
      result.skipped.push(`${where}: no such registration`);
      continue;
    }
    const problem = add(registration, c);
    if (problem) result.skipped.push(`${where}: ${problem}`);
    else result.applied++;
  }
}

const issues = (error: z.ZodError) =>
  error.issues.map((i) => `${i.path.join(".")} ${i.message}`).join("; ");

/** Applies one addition; returns why it couldn't be, if it couldn't. */
function add(registration: Registration, c: Addition): string | undefined {
  switch (c.add) {
    case "referencePhylogeny": {
      // A bibliographic reference unless the correction says otherwise.
      const parsed = ReferencePhylogeny.safeParse({ kind: "publication", ...(c.value as object) });
      if (!parsed.success) return issues(parsed.error);
      const list = registration.definition.referencePhylogenies;
      if (list.some((existing) => sameReference(existing, parsed.data))) {
        return "the old database now has it";
      }
      list.push(parsed.data);
      return undefined;
    }
    case "apomorphyStatement": {
      const parsed = z.string().min(1).safeParse(c.value);
      if (!parsed.success) return issues(parsed.error);
      if (registration.definition.apomorphyStatement) return "the record already has one";
      registration.definition.apomorphyStatement = parsed.data;
      return undefined;
    }
    case "specifier": {
      // The kind and links default, and the name is italicized if it isn't already.
      const value = c.value as Record<string, unknown>;
      const parsed = SpeciesSpecifier.safeParse({ kind: "species", links: [], ...value });
      if (!parsed.success) return issues(parsed.error);
      const specifier = parsed.data;
      const key = speciesName(specifier.name).toLowerCase();
      const list = registration.definition.specifiers;
      if (list.some((s) => s.kind === "species" && speciesName(s.name).toLowerCase() === key)) {
        return "the record already has it";
      }
      // In the definition's order: after the last specifier the definition names before it, or
      // first if it names none (or at the end if it doesn't name this one).
      // The qualifying clause is part of the definition (Art. 11.12).
      const { text: definition, qualifyingClause } = registration.definition;
      const text = qualifyingClause ? `${definition} ${qualifyingClause}` : definition;
      const at = whereNamed(text, specifier.name);
      const after = list.findLastIndex((s) => {
        const where = s.kind === "species" ? whereNamed(text, s.name) : -1;
        return where >= 0 && where < at;
      });
      if (!specifier.name.includes("_")) {
        specifier.name = italicizeSpecies(specifier.name, [specifier.name]);
      }
      list.splice(at < 0 ? list.length : after + 1, 0, specifier);
      return undefined;
    }
    case "preexisting": {
      const parsed = PreexistingAddition.safeParse(c.value);
      if (!parsed.success) return issues(parsed.error);
      if (registration.kind !== "name" || registration.name.type !== "converted") {
        return "not a converted name";
      }
      const preexisting = registration.name.preexisting;
      // The old database has no column for it, so it always has the converted name's spelling.
      if (parsed.data.spelling) preexisting.spelling = parsed.data.spelling;
      // The old database has no column for it either.
      if (parsed.data.parenthetical) preexisting.parenthetical = parsed.data.parenthetical;
      if (!("publication" in parsed.data)) {
        // Only its spelling, authors, parenthetical author or page, where the old database has
        // them wrong or lacks them.
        if (parsed.data.authors) preexisting.authors = parsed.data.authors;
        if (parsed.data.pages) {
          // A copy: other records may share the publication, and cite other pages of it.
          preexisting.publication = { ...preexisting.publication, pages: parsed.data.pages };
        }
        return undefined;
      }
      if (normal(preexisting.publication.title)) return "the old database now has a publication";
      preexisting.publication = parsed.data.publication;
      preexisting.authors = parsed.data.authors ?? parsed.data.publication.authors;
      return undefined;
    }
  }
}

/**
 * Where a definition names a species, or -1. The genus may be abbreviated ("E. oshaughnessyi"),
 * or come before or after another and a slash ("Enyalioides/Zimiamviasaurus annularis",
 * "Enyalioides/Morunasaurus groi"), and an aside may come between genus and epithet ("Chrysemys
 * (orig. Testudo) picta").
 */
function whereNamed(definition: string, name: string): number {
  const [genus = "", epithet = ""] = speciesName(name).split(" ");
  const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const pattern = new RegExp(
    `(?<![\\p{L}-])(?:${escape(genus)}|${escape(genus[0] ?? "")}\\.)(?:/\\p{Lu}\\p{Ll}+)?\\s+(?:\\([^)]*\\)\\s+)?${escape(epithet)}(?![\\p{L}-])`,
    "u",
  );
  const plain = definition.replace(/_/g, "");
  const found = plain.search(pattern);
  if (found >= 0) return found;
  // Misspelled as printed, and marked so, with the genus or the epithet as spelled here:
  // "Caenorhabiditis elegans [sic]", "Dolomena pulchellus [sic]".
  const sic = new RegExp(
    `(?<![\\p{L}-])(?:\\p{Lu}\\p{Ll}+\\s+${escape(epithet)}|${escape(genus)}\\s+\\p{Ll}+)\\s+\\[sic\\]`,
    "u",
  );
  return plain.search(sic);
}

/** Applies one specifier correction; returns why it couldn't be, if it couldn't. */
function correctSpecifier(registration: Registration, c: SpecifierCorrection): string | undefined {
  const list = registration.definition.specifiers;
  const key = speciesName(c.specifier).toLowerCase();
  const index = list.findIndex(
    (s) => s.kind === "species" && speciesName(s.name).toLowerCase() === key,
  );
  if (index < 0) {
    const apomorphy = list.findIndex(
      (s) => s.kind === "apomorphy" && s.name?.trim().toLowerCase() === key,
    );
    if (apomorphy < 0) return "the record has no such specifier";
    if (c.value === null) {
      list.splice(apomorphy, 1);
      return undefined;
    }
    const parsed = ApomorphyChange.safeParse(c.value);
    if (!parsed.success) return issues(parsed.error);
    list[apomorphy] = { ...(list[apomorphy] as ApomorphySpecifier), ...parsed.data };
    return undefined;
  }
  if (c.value === null) {
    list.splice(index, 1);
    return undefined;
  }
  const current = list[index] as SpeciesSpecifier;
  if ((c.value as { kind?: unknown }).kind === "specimen") {
    const specimen = SpecimenChange.safeParse(c.value);
    if (!specimen.success) return issues(specimen.error);
    const { role, extant, links } = current;
    list[index] = { role, ...(extant === undefined ? {} : { extant }), links, ...specimen.data };
    return undefined;
  }
  const parsed = SpecifierChange.safeParse(c.value);
  if (!parsed.success) return issues(parsed.error);
  const change = parsed.data;
  if (change.name && !change.name.includes("_")) {
    change.name = italicizeSpecies(change.name, [change.name]);
  }
  const corrected = { ...current, ...change };
  // Its records come from its links, unless the correction gives them.
  if (change.links && !change.taxonomicRecords) {
    const records = recordsFromLinks(change.links);
    if (records) corrected.taxonomicRecords = records;
    else delete corrected.taxonomicRecords;
  }
  list[index] = corrected;
  return undefined;
}

/** Applies one unpublication; returns why it couldn't be, if it couldn't. */
function unpublish(registration: Registration, c: Unpublication): string | undefined {
  if (c.expect !== "published") {
    return "only published → registered is supported";
  }
  if (registration.status !== c.expect) return `the record is now ${registration.status}`;
  const at = new Date(c.on);
  if (Number.isNaN(at.getTime())) return `"${c.on}" isn't a date`;
  registration.status = "registered";
  if (registration.number) registration.number = { ...registration.number, permanent: false };
  delete registration.publication;
  registration.history.push({
    at: at.toISOString(),
    from: "published",
    to: "registered",
    by: "import:corrections",
    comment: c.note,
  });
  return undefined;
}

/** Applies one withdrawal; returns why it couldn't be, if it couldn't. */
function withdraw(registration: Registration, c: Withdrawal): string | undefined {
  if (c.expect !== "returned") return "only returned → withdrawn is supported";
  if (registration.status !== c.expect) return `the record is now ${registration.status}`;
  const at = new Date(c.on);
  if (Number.isNaN(at.getTime())) return `"${c.on}" isn't a date`;
  registration.status = "withdrawn";
  registration.history.push({
    at: at.toISOString(),
    from: "returned",
    to: "withdrawn",
    by: "import:corrections",
    comment: c.note,
  });
  return undefined;
}

/** Applies one confirmation of publication; returns why it couldn't be, if it couldn't. */
function publish(registration: Registration, c: PublicationConfirmation): string | undefined {
  if (c.expect !== "registered" && c.expect !== "returned" && c.expect !== "submitted") {
    return "only registered, returned or submitted → published is supported";
  }
  if (registration.status !== c.expect) return `the record is now ${registration.status}`;
  const at = new Date(c.on);
  if (Number.isNaN(at.getTime())) return `"${c.on}" isn't a date`;
  const parsed = Publication.safeParse(c.publication);
  if (!parsed.success) return issues(parsed.error);
  registration.status = "published";
  if (registration.number) registration.number = { ...registration.number, permanent: true };
  registration.publication = parsed.data;
  registration.registeredOn ??= at.toISOString().slice(0, 10);
  registration.history.push({
    at: at.toISOString(),
    from: c.expect,
    to: "published",
    by: "import:corrections",
    comment: c.note,
  });
  return undefined;
}

/** Applies one protologue correction; returns why it couldn't be, if it couldn't. */
function correctProtologue(
  registration: Registration,
  c: ProtologueCorrection,
): string | undefined {
  if (!registration.publication) return "the record has no protologue";
  const parsed = Publication.partial().safeParse(c.protologue);
  if (!parsed.success) return issues(parsed.error);
  registration.publication = { ...registration.publication, ...parsed.data };
  return undefined;
}

/** Titles compared ignoring case, italics and a final period. */
const titleKey = (title: string | undefined) =>
  normal(title?.replace(/_/g, "")).replace(/\.$/, "").toLowerCase();

/** Applies one reference phylogeny correction; returns why it couldn't be, if it couldn't. */
function correctReferencePhylogeny(
  registration: Registration,
  c: ReferencePhylogenyCorrection,
): string | undefined {
  const list = registration.definition.referencePhylogenies;
  const current = list[c.referencePhylogeny - 1];
  if (!current) return "the record has no such reference phylogeny";
  if (current.kind !== "publication") return "it is not a bibliographic reference";
  if (c.expect?.figure !== undefined && normal(current.figure) !== normal(c.expect.figure)) {
    return `its figure is now ${JSON.stringify(current.figure)}`;
  }
  if (
    c.expect?.title !== undefined &&
    titleKey(current.publication.title) !== titleKey(c.expect.title)
  ) {
    return `it now cites ${JSON.stringify(current.publication.title)}`;
  }
  if (c.value === null) {
    list.splice(c.referencePhylogeny - 1, 1);
    return undefined;
  }
  const parsed = PublishedPhylogeny.omit({ kind: true }).partial().safeParse(c.value);
  if (!parsed.success) return issues(parsed.error);
  list[c.referencePhylogeny - 1] = { ...current, ...parsed.data };
  return undefined;
}

/** Every citation in a record, to correct in place. */
export function citationsOf(r: Registration): Publication[] {
  const found: (Publication | undefined)[] = [
    r.publication,
    ...r.definition.referencePhylogenies.map((p) =>
      p.kind === "publication" ? p.publication : undefined,
    ),
    ...r.annotations.map((a) => a.source),
  ];
  if (r.kind === "name") {
    if (r.name.type === "converted") found.push(r.name.preexisting.publication);
    if (r.name.type === "replacement") found.push(r.name.replaced.publication);
    found.push(r.name.conservation?.decision);
  }
  return found.filter((p) => p !== undefined);
}

/** Applies the italics corrections to the records' comments, in place: after the importer's own. */
export function italicizeComments(
  registrations: Registration[],
  corrections: Correction[],
  result: Applied,
) {
  const byNumber = new Map(registrations.map((r) => [r.number?.value, r]));
  for (const c of corrections) {
    if (!("italicize" in c)) continue;
    const registration = byNumber.get(c.number);
    const where = `${c.number} comments`;
    if (!registration?.authorComments) {
      result.skipped.push(`${where}: ${registration ? "no comments" : "no such registration"}`);
      continue;
    }
    let text = registration.authorComments;
    const missing: string[] = [];
    for (const word of c.italicize) {
      const pattern = new RegExp(
        `(?<![\\p{L}_-])${word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}_-])`,
        "gu",
      );
      const before = text;
      text = outsideItalics(text, (plain) => plain.replace(pattern, `_${word}_`));
      if (text === before) missing.push(word);
    }
    registration.authorComments = text;
    if (missing.length) result.skipped.push(`${where}: no ${missing.join(", ")} outside italics`);
    else result.applied++;
  }
}

/** Applies the citation corrections to every record, in place. */
export function correctCitations(
  registrations: Registration[],
  corrections: Correction[],
  result: Applied,
) {
  for (const c of corrections) {
    if (!("citation" in c)) continue;
    const forms = Array.isArray(c.citation) ? c.citation : [c.citation];
    const where = `citation ${forms[0]?.doi ?? forms[0]?.title}`;
    const removed = Object.keys(c.value).filter((key) => c.value[key] === null);
    const parsed = Publication.partial().safeParse(
      Object.fromEntries(Object.entries(c.value).filter(([, v]) => v !== null)),
    );
    if (!parsed.success) {
      result.skipped.push(`${where}: ${issues(parsed.error)}`);
      continue;
    }
    const matches = (p: Publication) =>
      forms.some(
        ({ doi, title, ...required }) =>
          (doi
            ? p.doi?.toLowerCase() === doi.toLowerCase()
            : titleKey(p.title) === titleKey(title)) &&
          Object.entries(required).every(
            ([key, value]) => String((p as Record<string, unknown>)[key] ?? "") === String(value),
          ),
      );
    let count = 0;
    for (const registration of registrations) {
      for (const p of citationsOf(registration)) {
        if (!matches(p)) continue;
        const fields = p as Record<string, unknown>;
        for (const [key, value] of Object.entries(parsed.data)) {
          if (c.fill && fields[key] !== undefined && fields[key] !== "") continue;
          fields[key] = value;
        }
        for (const key of removed) delete (p as Record<string, unknown>)[key];
        count++;
      }
    }
    if (count) result.applied++;
    else result.skipped.push(`${where}: no record cites it`);
  }
}
