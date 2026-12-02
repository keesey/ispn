import { readFileSync } from "node:fs";
import path from "node:path";

/**
 * The literature list, from content/society/literature.json (edited in the CMS). Text fields
 * are inline Markdown, so titles can italicize taxon names: "_Pyramidellidae_".
 */
export interface Citation {
  /** As they should appear: "Cantino, P. D., & K. de Queiroz". */
  authors: string;
  year: number;
  title: string;
  /** For an article: the journal, and where in it. */
  journal?: string;
  volume?: string;
  issue?: string;
  /** "242–244", or a single page. For a chapter, its pages in the book. */
  pages?: string;
  /** For a chapter: the book it appears in. */
  book?: { title: string; editors?: string; publisher?: string; url?: string };
  /** For a whole book (no journal or book): its publisher and length, e.g. "226" or "xv + 209". */
  publisher?: string;
  pageCount?: string;
  url?: string;
  doi?: string;
  /** E.g. "Ph.D. thesis, Göteborg University." */
  note?: string;
}

export interface LiteratureCategory {
  /** Anchor on the Literature page, e.g. "species" for /literature#species. */
  id: string;
  /** Inline Markdown. */
  title: string;
  citations: Citation[];
}

export function getLiterature(): LiteratureCategory[] {
  const file = path.join(process.cwd(), "../../content/society/literature.json");
  return JSON.parse(readFileSync(file, "utf8")).categories;
}
