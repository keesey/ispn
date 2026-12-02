import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { marked } from "marked";
import { parse } from "yaml";

/**
 * Society pages are Markdown files in content/society/ with YAML frontmatter, the format the
 * CMS edits. Read on every call, so the dev server sees edits.
 */
const CONTENT_DIR = path.join(process.cwd(), "../../content/society");

/**
 * Content as the app reads it: empty strings, nulls and empty lists removed, so an optional field
 * an editor cleared in the CMS reads as absent rather than as "".
 */
export function compact<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map(compact).filter((item) => !isEmpty(item)) as T;
  }
  if (isPlainObject(value)) {
    return Object.fromEntries(
      Object.entries(value)
        .map(([key, item]) => [key, compact(item)])
        .filter(([, item]) => !isEmpty(item)),
    ) as T;
  }
  return value;
}

function isEmpty(value: unknown): boolean {
  return (
    value === null ||
    value === undefined ||
    (typeof value === "string" && value.trim() === "") ||
    (Array.isArray(value) && value.length === 0) ||
    (isPlainObject(value) && Object.keys(value).length === 0)
  );
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Object.prototype.toString.call(value) === "[object Object]";
}

/** A JSON data file in content/society/, e.g. "governance.json". */
export function readSocietyJson<T>(file: string): T {
  return compact(JSON.parse(readFileSync(path.join(CONTENT_DIR, file), "utf8")));
}

export interface SocietyPage<Data> {
  /** Frontmatter. */
  data: Data & { title: string; description?: string };
  /** The Markdown body as HTML. Trusted: it comes from this repository. */
  html: string;
}

/**
 * Email addresses in Markdown (e.g. <cantino@ohio.edu>) become "cantino at ohio.edu", with the
 * two halves in data attributes, so they do not appear whole in the HTML. EmailLinks turns them
 * into mailto links in the browser, as the Email component does for lists of people.
 */
function maskEmails(html: string): string {
  return html.replace(
    /<a href="mailto:([^"@]+)@([^"]+)">[^<]*<\/a>/g,
    (_, user: string, domain: string) =>
      `<span data-email-user="${user}" data-email-domain="${domain}">${user} at ${domain}</span>`,
  );
}

function markdown(source: string): string {
  return maskEmails(marked.parse(source, { async: false }));
}

/** Inline Markdown from frontmatter (e.g. a membership type's description) as HTML. */
export function inlineMarkdown(source: string): string {
  return maskEmails(marked.parseInline(source, { async: false }));
}

/** A page's file, e.g. "about" for content/society/about.md or "news/2024-10-02". */
export function readSocietyPage<Data = object>(name: string): SocietyPage<Data> {
  const source = readFileSync(path.join(CONTENT_DIR, `${name}.md`), "utf8");
  // Lenient about line endings and a missing final newline, which the CMS may write.
  const match = /^---\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)([\s\S]*)$/.exec(source);
  if (!match) throw new Error(`content/society/${name}.md has no frontmatter`);
  return { data: compact(parse(match[1]!) ?? {}), html: markdown(match[2]!) };
}

/** The names of the pages in a folder, e.g. "news" → ["news/2024-10-02", ...]. */
export function listSocietyPages(folder: string): string[] {
  return readdirSync(path.join(CONTENT_DIR, folder))
    .filter((file) => file.endsWith(".md"))
    .map((file) => `${folder}/${file.slice(0, -".md".length)}`);
}
