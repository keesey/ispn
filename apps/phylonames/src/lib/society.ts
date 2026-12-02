import { readFileSync } from "node:fs";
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

export function readSocietyPage<Data = object>(name: string): SocietyPage<Data> {
  const source = readFileSync(path.join(CONTENT_DIR, `${name}.md`), "utf8");
  const match = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(source);
  if (!match) throw new Error(`content/society/${name}.md has no frontmatter`);
  return {
    data: parse(match[1]!),
    html: marked.parse(match[2]!, { async: false }),
  };
}

/** Inline Markdown from frontmatter (e.g. a membership type's description) as HTML. */
export function inlineMarkdown(source: string): string {
  return marked.parseInline(source, { async: false });
}
