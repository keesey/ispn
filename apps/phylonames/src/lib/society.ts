import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { marked } from "marked";
import { parse } from "yaml";

/**
 * Society pages are Markdown files in content/society/ with YAML frontmatter, the format the
 * CMS edits. Read on every call, so the dev server sees edits.
 */
const CONTENT_DIR = path.join(process.cwd(), "../../content/society");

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
  const match = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(source);
  if (!match) throw new Error(`content/society/${name}.md has no frontmatter`);
  return { data: parse(match[1]!), html: markdown(match[2]!) };
}

/** The names of the pages in a folder, e.g. "news" → ["news/2024-10-02", ...]. */
export function listSocietyPages(folder: string): string[] {
  return readdirSync(path.join(CONTENT_DIR, folder))
    .filter((file) => file.endsWith(".md"))
    .map((file) => `${folder}/${file.slice(0, -".md".length)}`);
}
