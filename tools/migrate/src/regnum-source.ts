/**
 * Where the RegNum importer's records come from:
 *
 * - FLMNH's dump of the old database (every submission, with its history), given by path as an
 *   argument or REGNUM_DUMP (in apps/phyloregnum/.env.local). It holds private data, so it stays
 *   outside the repository.
 * - Otherwise the public snapshot (apps/phyloregnum/data/snapshot.json), e.g. in CI.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import type { LegacyAccountImport } from "@ispn/regnum-db";
import type { Registration } from "../../../packages/regnum-schema/src/model.ts";
import type { SnapshotFile } from "../../../packages/regnum-schema/src/snapshot.ts";
import {
  addToRecords,
  citationsOf,
  correctCitations,
  italicizeComments,
  correctColumns,
  loadCorrections,
  type Applied,
} from "./regnum-corrections.ts";
import { readDump, type Row } from "./regnum-dump.ts";
import { datePublications, loadPublicationDates } from "./regnum-publication-dates.ts";
import {
  toRegistration as fromLegacy,
  italicizeAsides,
  italicizeClades,
  italicizeSpecies,
  OTHER_CLADES,
  type Backfill,
} from "./regnum-legacy.ts";
import { toRegistration as fromSnapshot } from "./regnum-model.ts";

export const ROOT = path.join(import.meta.dirname, "../../..");

if (!process.env.DATABASE_URL || !process.env.REGNUM_DUMP) {
  try {
    process.loadEnvFile(path.join(ROOT, "apps/phyloregnum/.env.local"));
  } catch {
    // Not there: the database and dump are reported missing where they're needed.
  }
}

export interface Source {
  description: string;
  records: { registration: Registration; backfill?: Backfill }[];
  /** The old database's accounts, which own its submissions: from the dump only. */
  legacyAccounts?: LegacyAccountImport[];
}

/**
 * The old database's accounts, without their passwords (docs/REBUILD_PLAN.md, Migration), and a
 * bare one for each submitter it has no account for (deleted ones), so that an administrator can
 * still link their submissions to someone.
 */
function legacyAccounts(users: Row[], submissions: Row[]): LegacyAccountImport[] {
  const text = (value: string | null | undefined) => value?.trim() || undefined;
  const accounts = new Map<number, LegacyAccountImport>();
  for (const user of users) {
    const id = Number(user.id);
    accounts.set(id, {
      id,
      email: text(user.email),
      given: text(user.first_name),
      family: text(user.last_name),
      institution: text(user.institution),
      ...(user.last_login
        ? { lastSignInAt: new Date(`${user.last_login.replace(" ", "T")}Z`) }
        : {}),
    });
  }
  for (const { submitted_by } of submissions) {
    const id = Number(submitted_by);
    if (submitted_by && !accounts.has(id)) accounts.set(id, { id });
  }
  return [...accounts.values()].sort((a, b) => a.id - b.id);
}

/**
 * Completes chapters of _Phylonyms_ (de Queiroz, Cantino & Gauthier 2020) cited by the book alone.
 * Each chapter there is titled with the clade name it establishes and written by that name's
 * definitional authors, so the protologue's missing title and authors come from the record. Its
 * pages, which the record can't give, are added in the corrections file.
 */
export function completePhylonymsChapter(r: Registration): void {
  const p = r.publication;
  if (r.kind !== "name" || !p) return;
  const book = p.type === "chapter" ? p.bookTitle : p.title;
  if (!book || !/^Phylonyms\b/.test(book)) return;
  if (p.type !== "chapter") {
    p.type = "chapter";
    p.bookTitle = book;
    p.title = "";
  }
  // The snapshot gives such a chapter the book's title as its own.
  if (!p.title.trim() || p.title === book) p.title = r.name.spelling;
  if (!p.authors.length) {
    p.authors = r.definitionalAuthors.map(({ family, given }) => ({
      family,
      ...(given ? { given } : {}),
    }));
  }
}

/**
 * Italicizes the titles of _Phylonyms_ chapters, each of which is the clade name it establishes
 * ("_Acrodonta_", "_Pan-Gekkota_"), wherever a record cites one.
 */
export function italicizePhylonymsChapters(r: Registration): void {
  for (const p of citationsOf(r)) {
    if (p.type !== "chapter" || !/^Phylonyms\b/.test(p.bookTitle ?? "")) continue;
    if (/^[A-Z][a-z]+(-[A-Z][a-z]+)*$/.test(p.title)) p.title = `_${p.title}_`;
  }
}

/** When _Phylonyms_ was published, and with it every name it established (Art. 5). */
const PHYLONYMS_DATE = "2020-04-30";

/**
 * Dates every _Phylonyms_ chapter a record cites to the book's publication, with or without a
 * DOI to date it by. After the corrections, which match these chapters by their year.
 */
export function datePhylonymsChapters(r: Registration): void {
  for (const p of citationsOf(r)) {
    if (p.type !== "chapter" || !/^Phylonyms\b/.test(p.bookTitle ?? "")) continue;
    if (!p.date || PHYLONYMS_DATE.startsWith(p.date)) p.date = PHYLONYMS_DATE;
  }
}

/**
 * Gives a preexisting name its publication's authors where the old database lists as many people
 * as the citation does: the same people, however spelled ("K. L. Han" for "K.-L. Han", "Tuberville"
 * for "Turbeville", "C. Linné" for "C. Linnaeus"), often because the citation was corrected from
 * its DOI's record. The name page shows the name's authors apart from the citation only where
 * they differ, which should mean a genuinely different authorship: some of the citation's authors
 * credited with the name, as in "Cuvier in Cuvier & Valenciennes" (ICZN Art. 50.1.1).
 */
export function citePreexistingAuthors(r: Registration): void {
  if (r.kind !== "name" || r.name.type !== "converted") return;
  const { preexisting } = r.name;
  const cited = preexisting.publication.authors;
  if (cited.length && preexisting.authors.length === cited.length) {
    preexisting.authors = cited.map((p) => ({ ...p }));
  }
}

/** Who imported records from the snapshot, in place of a submitter's account. */
const IMPORTER = "import:phyloregnum.org";

export function loadSource(dump = process.argv[2] ?? process.env.REGNUM_DUMP): Source {
  if (dump) {
    const tables = readDump(dump);
    const changes = new Map<string, Row[]>();
    for (const change of tables.status_change) {
      const id = change.submission_id ?? "";
      changes.set(id, [...(changes.get(id) ?? []), change]);
    }
    const corrections = loadCorrections();
    const applied: Applied = { applied: 0, skipped: [] };
    correctColumns(tables.submissions, corrections, applied);
    const records = tables.submissions.map((row) =>
      fromLegacy(row, changes.get(row.id ?? "") ?? []),
    );
    for (const { registration } of records) completePhylonymsChapter(registration);
    // Corrections to the converted records, before the names they correct are used below.
    addToRecords(
      records.map(({ registration }) => registration),
      corrections,
      applied,
    );
    correctCitations(
      records.map(({ registration }) => registration),
      corrections,
      applied,
    );
    datePublications(
      records.map(({ registration }) => registration),
      loadPublicationDates(),
      applied,
    );
    for (const skipped of applied.skipped) console.warn(`Correction skipped: ${skipped}`);
    for (const { registration } of records) {
      italicizePhylonymsChapters(registration);
      datePhylonymsChapters(registration);
      citePreexistingAuthors(registration);
    }
    // Clade names are italic too: every name submitted to the old database, and others that
    // definitions cite.
    const clades = new Set([
      ...records.flatMap(({ registration: r }) =>
        r.kind === "name" && /^[A-Z][a-z]+(-[A-Z][a-z]+)*$/.test(r.name.spelling)
          ? [r.name.spelling]
          : [],
      ),
      ...OTHER_CLADES,
    ]);
    // Species too, wherever any record names them, not only among a record's own specifiers.
    const species = [
      ...new Set(
        records.flatMap(({ registration: r }) =>
          r.definition.specifiers.flatMap((s) => (s.kind === "species" ? [s.name] : [])),
        ),
      ),
    ];
    const italicize = (text: string) =>
      italicizeClades(
        italicizeAsides(
          italicizeSpecies(
            text,
            // Those whose genus the text names, or that it names with the genus abbreviated:
            // "C. eydeana".
            species.filter((name) => {
              const [genus = "", epithet = ""] = name.replace(/_/g, "").split(" ");
              return (
                text.includes(genus) || (!!epithet && text.includes(`${genus[0]}. ${epithet}`))
              );
            }),
          ),
        ),
        clades,
      );
    for (const { registration } of records) {
      const { definition } = registration;
      definition.text = italicize(definition.text);
      if (definition.qualifyingClause) {
        definition.qualifyingClause = italicize(definition.qualifyingClause);
      }
      // The old database kept the authors' comments as plain text too.
      if (registration.authorComments) {
        registration.authorComments = italicize(registration.authorComments);
      }
    }
    const italics: Applied = { applied: 0, skipped: [] };
    italicizeComments(
      records.map(({ registration }) => registration),
      corrections,
      italics,
    );
    for (const skipped of italics.skipped) console.warn(`Correction skipped: ${skipped}`);
    applied.applied += italics.applied;
    return {
      description: `the old database's dump (${tables.submissions.length} submissions, ${applied.applied} ${applied.applied === 1 ? "correction" : "corrections"})`,
      records,
      legacyAccounts: legacyAccounts(tables.users, tables.submissions),
    };
  }
  const snapshot: SnapshotFile = JSON.parse(
    readFileSync(path.join(ROOT, "apps/phyloregnum/data/snapshot.json"), "utf8"),
  );
  const records = snapshot.records.map((record) => {
    const registration: Registration = { ...fromSnapshot(record), submitterId: IMPORTER };
    completePhylonymsChapter(registration);
    italicizePhylonymsChapters(registration);
    datePhylonymsChapters(registration);
    return { registration };
  });
  const dated: Applied = { applied: 0, skipped: [] };
  datePublications(
    records.map(({ registration }) => registration),
    loadPublicationDates(),
    dated,
  );
  for (const skipped of dated.skipped) console.warn(`Correction skipped: ${skipped}`);
  return {
    description: `the public snapshot (${snapshot.records.length} records)`,
    records,
  };
}
