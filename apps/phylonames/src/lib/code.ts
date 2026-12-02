import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

/**
 * The text of the PhyloCode lives in content/code/ at the repository root:
 *
 *   toc.json                   structure of the Code; drives navigation and page order
 *   <path>/index.html          body of the page at /code/<path>/ (an HTML fragment)
 *
 * Page bodies are HTML rather than Markdown so that every section id, which the Code is cited
 * by (e.g. /code/articles/8#note-8.3.1), carries over from the old site exactly.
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

/**
 * The structure of the Code. Read on every call rather than once per process: the dev server
 * does not reload modules when content files change, so a cached copy would go stale (e.g. a
 * page added to toc.json would 404 until a restart). The file is small; a build reads it a few
 * dozen times.
 */
export function getToc(): Toc {
  return JSON.parse(readFileSync(path.join(CONTENT_DIR, "toc.json"), "utf8"));
}

/** URL of an entry on phylonames.org. */
export function codeHref(entryPath: string): string {
  const [page, fragment] = entryPath.split("#");
  return `/code${page ? `/${page}` : ""}${fragment ? `#${fragment}` : ""}`;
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

function allPages(): CodePage[] {
  return walk(getToc().entries).map((page, i, all) => ({
    ...page,
    previous: all[i - 1]?.entry,
    next: all[i + 1]?.entry,
  }));
}

function contentFile(pagePath: string): string {
  return path.join(CONTENT_DIR, pagePath, "index.html");
}

/** Pages whose text has been migrated. Others are listed in the navigation but not built yet. */
export function migratedPages(): CodePage[] {
  return allPages().filter(({ entry }) => existsSync(contentFile(entry.path)));
}

export function findPage(pagePath: string): CodePage | undefined {
  return allPages().find(({ entry }) => entry.path === pagePath);
}

/**
 * Makes the heading of each identified section a link to that section, e.g. "8.1" becomes
 * <a href="#article-8.1">8.1</a>, so readers can click a heading to get a citable URL.
 */
export function linkSectionHeadings(html: string): string {
  return html.replace(
    /(<section\b[^>]*\bid="([^"]+)"[^>]*>\s*<h([1-6])\b[^>]*>)([\s\S]*?)(<\/h\3>)/g,
    (_, open: string, id: string, _level: string, text: string, close: string) =>
      `${open}<a class="section-link" href="#${id}">${text.trim()}</a>${close}`,
  );
}

/** The page's body, with linked section headings. Trusted HTML from this repository. */
export function readPageHtml(pagePath: string): string {
  return linkSectionHeadings(readFileSync(contentFile(pagePath), "utf8"));
}

/** Corrections to the print edition, listed on the title page. */
export function readErrataHtml(): string {
  return readFileSync(path.join(CONTENT_DIR, "errata.html"), "utf8");
}

/** The ids in a page's body: the anchors other pages can link to. */
export function pageIds(pagePath: string): string[] {
  return [...readFileSync(contentFile(pagePath), "utf8").matchAll(/\bid="([^"]+)"/g)].map(
    (match) => match[1]!,
  );
}

/** The entry at a path in toc.json, at any depth. */
export function findEntry(entryPath: string, entries = getToc().entries): TocEntry | undefined {
  for (const entry of entries) {
    if (entry.path === entryPath) return entry;
    const found = findEntry(entryPath, entry.children ?? []);
    if (found) return found;
  }
  return undefined;
}
