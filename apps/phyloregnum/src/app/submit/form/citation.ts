import type { PersonName, Publication } from "@ispn/regnum-schema";

/**
 * Reads a citation exported from a reference manager or a publisher's site into a Publication:
 * BibTeX, RIS, CSL JSON, EndNote (.enw) and NBIB (PubMed/MEDLINE). Citation.js reads BibTeX, RIS
 * and EndNote into CSL JSON, loaded only when one is read; NBIB, which it doesn't read, is read
 * here. CSL JSON then becomes a Publication. The format is recognized from the text, and only the
 * first citation is used. Titles keep italics as _underscores_ where the format marks them.
 */

export type CitationFormat = "BibTeX" | "RIS" | "CSL JSON" | "EndNote" | "NBIB";

export type CitationResult =
  | { ok: true; format: CitationFormat; publication: Publication; count: number }
  | { ok: false; error: string };

type Parsed = { publication: Publication; count: number };

export async function parseCitation(text: string): Promise<CitationResult> {
  const t = text.replace(/^\uFEFF/, "").trim();
  if (!t) return { ok: false, error: "There is no citation to read." };
  const format = detect(t);
  if (!format) {
    return {
      ok: false,
      error:
        "This doesn't look like BibTeX, RIS, CSL JSON, EndNote or NBIB. Check that the whole citation was copied.",
    };
  }
  let parsed: Parsed | undefined;
  try {
    parsed = format === "NBIB" ? parseNBIB(t) : fromCSL(await toCSL(format, t));
  } catch {
    parsed = undefined;
  }
  if (!parsed) return { ok: false, error: `The ${format} citation couldn't be read.` };
  return { ok: true, format, ...parsed };
}

function detect(t: string): CitationFormat | undefined {
  if (/^[[{]/.test(t)) return "CSL JSON";
  if (/^@[a-z]+\s*[{(]/im.test(t)) return "BibTeX";
  if (/^TY {2}- /m.test(t)) return "RIS";
  if (/^(PMID|FAU|TI {2}|DP {2})- /m.test(t)) return "NBIB";
  if (/^%0 /m.test(t)) return "EndNote";
  return undefined;
}

/** CSL JSON items: parsed, or read by Citation.js (loaded the first time it's needed). */
async function toCSL(format: CitationFormat, text: string): Promise<unknown[]> {
  if (format === "CSL JSON") {
    const json: unknown = JSON.parse(text);
    return Array.isArray(json) ? json : [json];
  }
  const [{ Cite }] = await Promise.all([
    import("@citation-js/core"),
    format === "BibTeX" && import("@citation-js/plugin-bibtex"),
    format === "RIS" && import("@citation-js/plugin-ris"),
    format === "EndNote" && import("@citation-js/plugin-enw"),
  ]);
  return new Cite(text).data;
}

// ── Shared ─────────────────────────────────────────────────────────────────────────────────

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

function monthNumber(month: string | number | undefined): number | undefined {
  if (month === undefined || month === "") return undefined;
  const n = Number(month);
  if (Number.isInteger(n) && n >= 1 && n <= 12) return n;
  const i = MONTHS.indexOf(String(month).trim().slice(0, 3).toLowerCase());
  return i < 0 ? undefined : i + 1;
}

/** An ISO date ("2020", "2020-04", "2020-04-29") from its parts, or undefined without a year. */
function isoDate(
  year: string | number | undefined,
  month?: string | number,
  day?: string | number,
): string | undefined {
  const y = String(year ?? "").match(/\d{4}/)?.[0];
  if (!y) return undefined;
  const m = monthNumber(month);
  if (!m) return y;
  const d = Number(String(day ?? "").match(/\d{1,2}/)?.[0]);
  const pad = (n: number) => String(n).padStart(2, "0");
  return d >= 1 && d <= 31 ? `${y}-${pad(m)}-${pad(d)}` : `${y}-${pad(m)}`;
}

/** "Last, First" or "Last, Suffix, First", as NBIB's FAU writes names. */
function invertedName(name: string): PersonName | undefined {
  const parts = name.split(",").map((s) => s.trim());
  const family = parts[0];
  if (!family) return undefined;
  if (parts.length >= 3) return clean({ family, given: parts[2], suffix: parts[1] }) as PersonName;
  return clean({ family, given: parts[1] }) as PersonName;
}

/** "123-145", "123--145" and MEDLINE's "123-45" as "123–145". */
function pageRange(pages: string | undefined): string | undefined {
  if (!pages) return undefined;
  const match = pages.trim().match(/^(\w*?)(\d+)\s*(?:-+|–|—)\s*(\w*?)(\d+)$/);
  if (!match) return pages.trim() || undefined;
  const [, p1 = "", start = "", p2 = "", end = ""] = match;
  const full =
    !p2 && end.length < start.length ? start.slice(0, start.length - end.length) + end : end;
  return `${p1}${start}–${p2}${full}`;
}

function doi(value: string | undefined): string | undefined {
  const d = value
    ?.trim()
    .replace(/^(https?:\/\/(dx\.)?doi\.org\/|doi:\s*)/i, "")
    .replace(/\s*\[doi\]$/, "");
  return d && /^10\./.test(d) ? d : undefined;
}

/** ISBNs or ISSNs, as one value: "1175-5326, 1175-5334". */
function standardNumbers(values: string[]): string | undefined {
  const numbers = [...new Set(values.flatMap((v) => v.split(/[,;]/)).map((v) => v.trim()))];
  return numbers.filter(Boolean).join(", ") || undefined;
}

/** Drops empty strings, empty lists and undefined values. */
function clean<T extends object>(o: T): T {
  return Object.fromEntries(
    Object.entries(o).filter(
      ([, v]) => v !== undefined && v !== "" && !(Array.isArray(v) && v.length === 0),
    ),
  ) as T;
}

function publication(p: Partial<Publication> & Pick<Publication, "type">): Publication {
  const { authors = [], editors, title = "", ...rest } = p;
  const result: Publication = {
    ...clean(rest),
    authors,
    title: title.replace(/\s+/g, " ").trim(),
    ...(editors?.length ? { editors } : {}),
  };
  // Only these types have the fields; another type's would be hidden but still saved.
  if (result.type !== "article") {
    delete result.journal;
    if (result.type !== "chapter") {
      delete result.volume;
      delete result.issue;
    }
  }
  if (result.type !== "chapter") {
    delete result.bookTitle;
    delete result.editors;
  }
  if (result.type !== "book") delete result.edition;
  if (result.type !== "article") delete result.issn;
  if (result.type !== "book" && result.type !== "chapter") {
    delete result.isbn;
    delete result.seriesEditors;
  }
  return result;
}

const people = (names: (string | undefined)[], parse = invertedName): PersonName[] =>
  names.flatMap((n) => (n ? (parse(n) ?? []) : []));

// ── NBIB ───────────────────────────────────────────────────────────────────────────────────

/** Each tag's values, in order, from lines matching `line` (tag, value); others continue the last. */
function tagged(text: string, line: RegExp): Map<string, string[]> {
  const tags = new Map<string, string[]>();
  let last: string[] | undefined;
  for (const raw of text.split(/\r?\n/)) {
    const match = raw.match(line);
    if (match) {
      const [, tag = "", value = ""] = match;
      // A second record begins: stop at the first.
      if (tag === "PMID" && tags.has(tag)) break;
      last = tags.get(tag) ?? [];
      tags.set(tag, last);
      last.push(value.trim());
    } else if (last && raw.trim()) {
      last[last.length - 1] += ` ${raw.trim()}`;
    }
  }
  return tags;
}

/** How many records the text has, counting a tag each one starts with. */
const records = (text: string, start: RegExp) => text.match(start)?.length ?? 1;

function parseNBIB(text: string): Parsed | undefined {
  const tags = tagged(text, /^([A-Z]{2,4})\s*- (.*)$/);
  const one = (...keys: string[]) => keys.map((k) => tags.get(k)?.[0]).find(Boolean);
  const all = (key: string) => tags.get(key) ?? [];
  // FAU has full names ("Keesey, T Michael"); AU only initials ("Keesey TM").
  const authors = all("FAU").length
    ? people(all("FAU"))
    : people(all("AU"), (n) => {
        const match = n.match(/^(.*\S)\s+([A-Z]+)$/);
        return match ? { family: match[1]!, given: match[2] } : { family: n };
      });
  const bookTitle = one("BTI");
  const type: Publication["type"] = bookTitle
    ? one("TI")
      ? "chapter"
      : "book"
    : one("JT", "TA")
      ? "article"
      : "other";
  const [y, m, d] = (one("DP") ?? "").split(/\s+/);
  const ids = [...all("AID"), ...all("LID")];
  return {
    count: records(text, /^PMID- /gm),
    publication: publication({
      type,
      authors,
      editors: people(all("FED")),
      title: one("TI", "BTI") ?? "",
      journal: one("JT", "TA"),
      bookTitle: type === "chapter" ? bookTitle : undefined,
      date: isoDate(y, m, d),
      volume: one("VI"),
      issue: one("IP"),
      pages: pageRange(one("PG")),
      publisher: type === "article" ? undefined : one("PB"),
      place: type === "article" ? undefined : one("PL"),
      doi: doi(ids.find((id) => id.endsWith("[doi]"))),
      // "1095-9203 (Electronic)", "0036-8075 (Linking)": the print and online ISSNs.
      issn: standardNumbers(all("IS").filter((n) => !/\(Linking\)/.test(n))),
      isbn: standardNumbers(all("ISBN")),
    }),
  };
}

// ── CSL JSON ───────────────────────────────────────────────────────────────────────────────

interface CslName {
  family?: string;
  given?: string;
  suffix?: string;
  literal?: string;
  "non-dropping-particle"?: string;
}

interface CslItem {
  type?: string;
  title?: string;
  "container-title"?: string | string[];
  author?: CslName[];
  editor?: CslName[];
  issued?: { "date-parts"?: (string | number)[][]; raw?: string; literal?: string };
  volume?: string | number;
  issue?: string | number;
  page?: string;
  publisher?: string;
  "publisher-place"?: string;
  edition?: string | number;
  "collection-editor"?: CslName[];
  ISBN?: string | string[];
  ISSN?: string | string[];
  DOI?: string;
  URL?: string;
}

const CSL_TYPES: Record<string, Publication["type"]> = {
  "article-journal": "article",
  "article-magazine": "article",
  "article-newspaper": "article",
  article: "article",
  chapter: "chapter",
  "entry-encyclopedia": "chapter",
  "entry-dictionary": "chapter",
  "paper-conference": "chapter",
  book: "book",
  thesis: "thesis",
};

/** CSL's rich text (<i>, <b>, <sup>, …) as inline Markdown: italics as underscores. */
function cslText(text: string | undefined): string | undefined {
  return text
    ?.replace(/<i>(.*?)<\/i>/g, "_$1_")
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
}

function fromCSL(data: unknown[]): Parsed | undefined {
  const items = data as CslItem[];
  const item = items[0];
  if (!item || typeof item !== "object" || !("title" in item || "author" in item)) return;
  const names = (list: CslName[] | undefined) =>
    (list ?? []).flatMap((n): PersonName[] => {
      const family = [n["non-dropping-particle"], n.family ?? n.literal].filter(Boolean).join(" ");
      return family ? [clean({ family, given: n.given, suffix: n.suffix }) as PersonName] : [];
    });
  const container = [item["container-title"]].flat()[0];
  let type = CSL_TYPES[item.type ?? ""] ?? "other";
  if (type === "chapter" && !container) type = "other";
  const [y, m, d] = item.issued?.["date-parts"]?.[0] ?? [];
  const str = (v: string | number | undefined) => (v === undefined ? undefined : String(v));
  return {
    count: items.length,
    publication: publication({
      type,
      authors: names(item.author),
      editors: names(item.editor),
      title: cslText(item.title) ?? "",
      journal: cslText(container),
      bookTitle: cslText(container),
      date: isoDate(y ?? item.issued?.raw ?? item.issued?.literal, m, d),
      volume: str(item.volume),
      issue: str(item.issue),
      pages: pageRange(item.page),
      publisher: item.publisher,
      place: item["publisher-place"],
      edition: str(item.edition),
      seriesEditors: names(item["collection-editor"]),
      isbn: standardNumbers([item.ISBN ?? []].flat()),
      issn: standardNumbers([item.ISSN ?? []].flat()),
      doi: doi(item.DOI),
      url: item.URL,
    }),
  };
}
