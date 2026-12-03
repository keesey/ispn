/**
 * Corrections to the old RegNum database (data/regnum-corrections.yaml). See that file for the
 * format. Two kinds:
 *
 * - Column corrections replace a column of a submission before it is converted, so the
 *   importer's rules (restoring specifiers, italics) run on the corrected text.
 * - Additions add to a converted record, in the data model's terms, checked against its schema.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { parse } from "yaml";
import { z } from "zod";
import {
  PersonName,
  Publication,
  ReferencePhylogeny,
  SpeciesSpecifier,
  type Registration,
} from "../../../packages/regnum-schema/src/model.ts";
import type { Row } from "./regnum-dump.ts";
import { italicizeSpecies, speciesName } from "./regnum-legacy.ts";

interface ColumnCorrection {
  number: number;
  column: string;
  expect?: string | null;
  value: string;
  note?: string;
}

interface Addition {
  number: number;
  add: "referencePhylogeny" | "preexisting";
  value: unknown;
  note?: string;
}

/** Renames or otherwise corrects one species specifier, or removes it (value: null). */
interface SpecifierCorrection {
  number: number;
  /** The specifier's species name, as imported. */
  specifier: string;
  value: unknown;
  note?: string;
}

type Correction = ColumnCorrection | Addition | SpecifierCorrection;

const SpecifierChange = SpeciesSpecifier.omit({ kind: true }).partial();

/** A converted name's preexisting name: its authors (else the publication's) and publication. */
const PreexistingAddition = z.object({
  authors: z.array(PersonName).optional(),
  publication: Publication,
});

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

/** The same reference: by DOI, or else by title. */
function sameReference(a: ReferencePhylogeny, b: ReferencePhylogeny): boolean {
  const key = (p: ReferencePhylogeny) =>
    p.publication?.doi?.toLowerCase() ?? normal(p.publication?.title).toLowerCase();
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
      const parsed = ReferencePhylogeny.safeParse(c.value);
      if (!parsed.success) return issues(parsed.error);
      const list = registration.definition.referencePhylogenies;
      if (list.some((existing) => sameReference(existing, parsed.data))) {
        return "the old database now has it";
      }
      list.push(parsed.data);
      return undefined;
    }
    case "preexisting": {
      const parsed = PreexistingAddition.safeParse(c.value);
      if (!parsed.success) return issues(parsed.error);
      if (registration.kind !== "name" || registration.name.type !== "converted") {
        return "not a converted name";
      }
      const preexisting = registration.name.preexisting;
      if (normal(preexisting.publication.title)) return "the old database now has a publication";
      preexisting.publication = parsed.data.publication;
      preexisting.authors = parsed.data.authors ?? parsed.data.publication.authors;
      return undefined;
    }
  }
}

/** Applies one specifier correction; returns why it couldn't be, if it couldn't. */
function correctSpecifier(registration: Registration, c: SpecifierCorrection): string | undefined {
  const list = registration.definition.specifiers;
  const key = speciesName(c.specifier).toLowerCase();
  const index = list.findIndex(
    (s) => s.kind === "species" && speciesName(s.name).toLowerCase() === key,
  );
  if (index < 0) return "the record has no such specifier";
  if (c.value === null) {
    list.splice(index, 1);
    return undefined;
  }
  const parsed = SpecifierChange.safeParse(c.value);
  if (!parsed.success) return issues(parsed.error);
  const change = parsed.data;
  if (change.name && !change.name.includes("_")) {
    change.name = italicizeSpecies(change.name, [change.name]);
  }
  list[index] = { ...(list[index] as SpeciesSpecifier), ...change };
  return undefined;
}
