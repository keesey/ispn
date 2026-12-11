import type { Publication, Specifier } from "@ispn/regnum-schema";
import {
  definitionTypeLabel,
  listRecords,
  nameString,
  peopleNames,
  plainText,
  yearOf,
  type RegNumRecord,
} from "./records";

/**
 * Search over the published records. Every word of the query must appear somewhere in a record;
 * records rank by where: the name itself first, then its authors, then the definition and
 * specifiers, then the citations. Case, accents and punctuation are ignored, so "pan aves"
 * finds Pan-Aves. A query that is only a number looks up that registration number. A query
 * shorter than {@link MIN_QUERY_LENGTH} characters, once trimmed, isn't searched.
 */

/** The fewest characters, after trimming, that a query needs before it is searched. */
export const MIN_QUERY_LENGTH = 2;

/** Whether a query is long enough to search: at least {@link MIN_QUERY_LENGTH} characters, trimmed. */
export function isSearchable(query: string): boolean {
  return [...query.trim()].length >= MIN_QUERY_LENGTH;
}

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

/** The index of the records last loaded; rebuilt when they are reloaded. */
let index: { from: RegNumRecord[]; entries: Indexed[] } | undefined;

function citationText(p: Publication | undefined): (string | undefined)[] {
  return p ? [p.title, p.bookTitle, p.journal, peopleNames(p.authors), yearOf(p), p.doi] : [];
}

function specifierText(s: Specifier): (string | undefined)[] {
  switch (s.kind) {
    case "species":
      return [s.name, s.authors];
    case "specimen":
      return [s.typifies?.name, s.typifies?.authors, s.repository, s.collectionData, s.description];
    case "apomorphy":
      return [s.name, s.description];
  }
}

function indexOf(record: RegNumRecord): Indexed {
  const { name, definition, definitionalAuthors, publication } = record.registration;
  const preexisting = name.type === "converted" ? name.preexisting : undefined;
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
      nameString(record),
      peopleNames(definitionalAuthors),
      peopleNames(preexisting?.parenthetical?.authors),
      peopleNames(preexisting?.authors),
      name.type === "replacement" ? peopleNames(name.nominalAuthors) : undefined,
    ]),
    definition: text([
      definition.text,
      definition.qualifyingClause,
      definition.apomorphyStatement,
      definitionTypeLabel(record),
      ...definition.specifiers.flatMap(specifierText),
    ]),
    citations: text([...citationText(publication), ...citationText(preexisting?.publication)]),
  };
}

async function getIndex(): Promise<Indexed[]> {
  const records = await listRecords();
  if (index?.from !== records) index = { from: records, entries: records.map(indexOf) };
  return index.entries;
}

/**
 * Whether every word appears in the text: as a whole word or the start of one, except that
 * numbers (years, pages) must match whole, so "175" doesn't find 1758.
 */
function hasAll(text: string, words: string[]): boolean {
  const padded = ` ${text} `;
  return words.every((word) => padded.includes(/^\d+$/.test(word) ? ` ${word} ` : ` ${word}`));
}

export async function search(query: string): Promise<SearchResult[]> {
  if (!isSearchable(query)) return [];
  const q = normalize(query);
  if (!q) return [];
  if (/^\d+$/.test(q)) {
    const record = (await getIndex()).find((entry) => entry.record.number === Number(q))?.record;
    return record ? [{ record, matched: "number" }] : [];
  }
  const words = q.split(" ");
  const ranked: { result: SearchResult; score: number }[] = [];

  for (const entry of await getIndex()) {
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

/**
 * Where the query appears in a name, as [start, end) ranges of the name's own characters, for
 * highlighting: the whole query wherever it appears, as names match it (so "aves" in Pan-Aves),
 * or else each word of it at the start of a word. Matched as {@link normalize} matches, ignoring
 * case, accents and punctuation.
 */
export function matchRanges(name: string, query: string): [number, number][] {
  const q = normalize(query);
  if (!q) return [];
  // The name normalized as normalize() does, with where each normalized character came from.
  let text = "";
  const from: [number, number][] = [];
  let offset = 0;
  for (const char of name) {
    const folded = char.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
    const span: [number, number] = [offset, offset + char.length];
    if (/^[\p{L}\p{N}]+$/u.test(folded)) {
      text += folded;
      for (let i = 0; i < folded.length; i++) from.push(span);
    } else if (text && !text.endsWith(" ")) {
      text += " ";
      from.push(span);
    }
    offset += char.length;
  }
  const ranges: [number, number][] = [];
  const find = (needle: string, atWordStart: boolean) => {
    for (let i = text.indexOf(needle); i >= 0; i = text.indexOf(needle, i + 1)) {
      if (atWordStart && i > 0 && text[i - 1] !== " ") continue;
      ranges.push([from[i]![0], from[i + needle.length - 1]![1]]);
    }
  };
  find(q, false);
  if (!ranges.length) for (const word of q.split(" ")) find(word, true);
  // In order, overlapping ranges merged.
  ranges.sort((a, b) => a[0] - b[0]);
  return ranges.reduce<[number, number][]>((merged, range) => {
    const last = merged.at(-1);
    if (last && range[0] <= last[1]) last[1] = Math.max(last[1], range[1]);
    else merged.push(range);
    return merged;
  }, []);
}
