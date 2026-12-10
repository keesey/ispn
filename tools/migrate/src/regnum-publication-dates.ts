/**
 * Full publication dates (Art. 5) for works the old database dates only by year
 * (data/regnum-publication-dates.yaml), by DOI.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { parse } from "yaml";
import type { Registration } from "../../../packages/regnum-schema/src/model.ts";
import { type Applied, citationsOf } from "./regnum-corrections.ts";

const FILE = path.join(import.meta.dirname, "../data/regnum-publication-dates.yaml");

/** DOI (lowercase) to date. */
export function loadPublicationDates(file = FILE): Map<string, string> {
  const entries = (parse(readFileSync(file, "utf8")) ?? []) as { doi: string; date: string }[];
  return new Map(entries.map(({ doi, date }) => [doi.toLowerCase(), date]));
}

/**
 * Gives every citation of a dated DOI its full date, in place, where the date it has is that
 * date's year (or a less precise form of it); reports the rest.
 */
export function datePublications(
  registrations: Registration[],
  dates: Map<string, string>,
  result: Applied,
) {
  const used = new Set<string>();
  for (const registration of registrations) {
    for (const p of citationsOf(registration)) {
      const doi = p.doi?.toLowerCase();
      const date = doi && dates.get(doi);
      if (!date || p.date === date) continue;
      if (p.date && date.startsWith(p.date)) {
        p.date = date;
        used.add(doi);
      } else {
        result.skipped.push(
          `publication date ${doi}: ${date}, but RegNum ${registration.number?.value ?? registration.id} cites it as ${p.date ?? "undated"}`,
        );
      }
    }
  }
  result.applied += used.size;
}
