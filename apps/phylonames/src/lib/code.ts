import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

/**
 * The text of the PhyloCode lives in content/code/ at the repository root:
 *
 *   toc.json                   structure of the Code; drives navigation and page order
 *   <path>/index.html          body of the page at /code/<path>/ (an HTML fragment)
 *
 * Page bodies are HTML rather than Markdown so that every section id, which the Code is cited
 * by (e.g. /code/articles/8/#note-8.3.1), carries over from the old site exactly.
 */
const CONTENT_DIR = path.join(process.cwd(), "../../content/code");

export interface TocEntry {
  /** Path under /code/, without slashes at either end. May end in a #fragment. */
  path: string;
  /** Lead of the entry, shown in bold, e.g. "Article 8". */
  label: string;
  /** Rest of the entry, e.g. "Registration". */
  title?: string;
  /** The entry has no page of its own; its URL goes to its first page. */
  redirect?: boolean;
  children?: TocEntry[];
}

interface Toc {
  title: string;
  shortTitle: string;
  version: string;
  authors: string[];
  entries: TocEntry[];
}

export interface CodePage {
  entry: TocEntry;
  /** Enclosing entries, outermost first, e.g. Division II, Chapter III. */
  ancestors: TocEntry[];
  previous?: TocEntry;
  next?: TocEntry;
}

export const toc: Toc = JSON.parse(readFileSync(path.join(CONTENT_DIR, "toc.json"), "utf8"));

/** URL of an entry on phylonames.org. */
export function codeHref(entryPath: string): string {
  const [page, fragment] = entryPath.split("#");
  return `/code/${page ? `${page}/` : ""}${fragment ? `#${fragment}` : ""}`;
}

/** "Article 8. Registration" */
export function entryName(entry: TocEntry): string {
  return entry.title ? `${entry.label}. ${entry.title}` : entry.label;
}

function isPage(entry: TocEntry): boolean {
  return !entry.redirect && !entry.path.includes("#");
}

/** Every page of the Code in reading order, each with its ancestors. */
function walk(entries: TocEntry[], ancestors: TocEntry[] = []): CodePage[] {
  return entries.flatMap((entry) => [
    ...(isPage(entry) ? [{ entry, ancestors }] : []),
    ...walk(entry.children ?? [], [...ancestors, entry]),
  ]);
}

const pages: CodePage[] = walk(toc.entries).map((page, i, all) => ({
  ...page,
  previous: all[i - 1]?.entry,
  next: all[i + 1]?.entry,
}));

function contentFile(pagePath: string): string {
  return path.join(CONTENT_DIR, pagePath, "index.html");
}

/** Pages whose text has been migrated. Others are listed in the navigation but not built yet. */
export function migratedPages(): CodePage[] {
  return pages.filter(({ entry }) => existsSync(contentFile(entry.path)));
}

export function findPage(pagePath: string): CodePage | undefined {
  return pages.find(({ entry }) => entry.path === pagePath);
}

/** The page's body. Trusted HTML from this repository. */
export function readPageHtml(pagePath: string): string {
  return readFileSync(contentFile(pagePath), "utf8");
}
