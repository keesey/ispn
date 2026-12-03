import { listRecords, peopleNames, plainText, type RegNumRecord } from "./records";

/**
 * Search over the published records. Every word of the query must appear somewhere in a record;
 * records rank by where: the name itself first, then its authors, then the definition and
 * specifiers, then the citations. Case, accents and punctuation are ignored, so "pan aves"
 * finds Pan-Aves. A query that is only a number looks up that registration number.
 */

export interface SearchResult {
  record: RegNumRecord;
  /** Which part of the record matched best. */
  matched: "number" | "name" | "authors" | "definition" | "citations";
}

/** Searchable text, by how strongly a match there counts. */
interface Indexed {
  record: RegNumRecord;
  name: string;
  authors: string;
  definition: string;
  citations: string;
}

export function normalize(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

let index: Indexed[] | undefined;

function getIndex(): Indexed[] {
  index ??= listRecords().map((record) => {
    const specifiers = (record.specifiers ?? []).flatMap((s) => [
      s.name,
      s.characterName,
      s.crown?.name,
      peopleNames(s.authors),
    ]);
    const citations = [record.citation, record.preexisting?.citation].flatMap((c) =>
      c ? [c.title, c.sectionTitle, c.journal, peopleNames(c.authors), c.year, c.doi] : [],
    );
    const text = (parts: (string | undefined)[]) =>
      normalize(
        parts
          .filter(Boolean)
          .map((part) => plainText(part!))
          .join(" "),
      );
    return {
      record,
      name: text([record.name]),
      authors: text([
        record.nameString,
        peopleNames(record.authors),
        peopleNames(record.preexisting?.authors),
      ]),
      definition: text([
        record.definition,
        record.qualifyingClause,
        record.definitionType,
        ...specifiers,
      ]),
      citations: text(citations),
    };
  });
  return index;
}

/**
 * Whether every word appears in the text: as a whole word or the start of one, except that
 * numbers (years, pages) must match whole, so "175" doesn't find 1758.
 */
function hasAll(text: string, words: string[]): boolean {
  const padded = ` ${text} `;
  return words.every((word) => padded.includes(/^\d+$/.test(word) ? ` ${word} ` : ` ${word}`));
}

export function search(query: string): SearchResult[] {
  const q = normalize(query);
  if (!q) return [];
  if (/^\d+$/.test(q)) {
    const record = getIndex().find((entry) => entry.record.number === Number(q))?.record;
    return record ? [{ record, matched: "number" }] : [];
  }
  const words = q.split(" ");
  const ranked: { result: SearchResult; score: number }[] = [];

  for (const entry of getIndex()) {
    const { record } = entry;
    let result: SearchResult | undefined;
    let score = 0;
    if (entry.name === q) {
      result = { record, matched: "name" };
      score = 90;
    } else if (entry.name.startsWith(q)) {
      result = { record, matched: "name" };
      score = 80;
    } else if (entry.name.includes(q)) {
      result = { record, matched: "name" };
      score = 70;
    } else if (hasAll(entry.authors, words)) {
      result = { record, matched: "authors" };
      score = 50;
    } else if (hasAll(`${entry.name} ${entry.authors} ${entry.definition}`, words)) {
      result = { record, matched: "definition" };
      score = 30;
    } else if (
      hasAll(`${entry.name} ${entry.authors} ${entry.definition} ${entry.citations}`, words)
    ) {
      result = { record, matched: "citations" };
      score = 10;
    }
    if (result) ranked.push({ result, score });
  }

  // Best matches first; alphabetical within each kind of match.
  return ranked
    .sort(
      (a, b) => b.score - a.score || a.result.record.name.localeCompare(b.result.record.name, "en"),
    )
    .map(({ result }) => result);
}
