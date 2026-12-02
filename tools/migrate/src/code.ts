// Migrates the PhyloCode from the old keesey/phylocode repository into this monorepo.
//
//   yarn workspace @ispn/migrate code <path to phylocode/src>
//
// Writes:
//   content/code/<path>/index.html    body of each Code page (see content/code/README.md)
//   content/code/index.html           the Code's title page
//   apps/phylonames/public/...        redirect stubs for the old site's moved URLs
//
// A one-time import, kept for the record. content/code/ has since been corrected by hand (ids
// that disagreed with their headings, broken anchors, heading levels), so rerunning this would
// undo those corrections. content/code/toc.json was always maintained by hand.
import { mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";

const ORIGIN = "https://www.phylonames.org";
const repoRoot = path.resolve(import.meta.dirname, "../../..");
const contentDir = path.join(repoRoot, "content/code");
const publicDir = path.join(repoRoot, "apps/phylonames/public");

const legacyDir = process.argv[2];
if (!legacyDir) {
  console.error("Usage: yarn workspace @ispn/migrate code <path to phylocode/src>");
  process.exit(1);
}

// --- Reading the old site --------------------------------------------------------------------

/** Every HTML file under a directory, as paths relative to it. */
function htmlFiles(dir: string, prefix = ""): string[] {
  return readdirSync(path.join(dir, prefix)).flatMap((name) => {
    const rel = path.join(prefix, name);
    if (statSync(path.join(dir, rel)).isDirectory()) return htmlFiles(dir, rel);
    return name.endsWith(".html") ? [rel] : [];
  });
}

/** The target of a meta-refresh redirect page, or undefined for a real page. */
function refreshTarget(html: string): string | undefined {
  return /http-equiv="refresh"\s+content="0;\s*url\s*=\s*([^"]+)"/i.exec(html)?.[1]?.trim();
}

/** Text between the first `open` tag and its closing tag (no nesting of the same tag). */
function between(html: string, open: string, close: string): string | undefined {
  const start = html.indexOf(open);
  if (start < 0) return undefined;
  const end = html.indexOf(close, start);
  return html.slice(start + open.length, end);
}

// --- Old URLs --------------------------------------------------------------------------------

/** "/code/articles/8" → "articles/8"; "/code" → "". Undefined for URLs outside the Code. */
function codePath(url: string): string | undefined {
  const match = /^\/code(?:\/(.*?))?\/?$/.exec(url);
  return match ? (match[1] ?? "") : undefined;
}

/** Old Code pages that only redirected, by path: "chapters/2" → "/code/articles/4". */
const codeRedirects = new Map<string, string>();
for (const file of htmlFiles(path.join(legacyDir, "code"))) {
  const target = refreshTarget(readFileSync(path.join(legacyDir, "code", file), "utf8"));
  if (target) codeRedirects.set(path.dirname(file).replace(/^\.$/, ""), target);
}

/**
 * The current address of a link on the old site: follows the old redirect pages, and adds the
 * trailing slash the new site uses. A fragment on the link wins over one on the redirect.
 */
function currentUrl(url: string): string {
  if (url.startsWith("//")) return `https:${url}`;
  const [pathname = "", fragment] = url.split("#");
  let page = codePath(pathname);
  if (page === undefined) {
    return pathname.startsWith("/") && pathname !== "/" && !pathname.endsWith("/")
      ? `${pathname}/${fragment ? `#${fragment}` : ""}`
      : url;
  }
  let redirectFragment: string | undefined;
  for (let seen = 0; codeRedirects.has(page) && seen < 10; seen++) {
    const redirect: string = codeRedirects.get(page)!;
    const [target = "", targetFragment] = redirect.split("#");
    page = codePath(target) ?? page;
    redirectFragment = targetFragment;
  }
  const hash = fragment ?? redirectFragment;
  return `/code/${page ? `${page}/` : ""}${hash ? `#${hash}` : ""}`;
}

// --- Cleaning page bodies --------------------------------------------------------------------

function rewriteLinks(html: string): string {
  return html.replace(/href="([^"#][^"]*)"/g, (_, url: string) => `href="${currentUrl(url)}"`);
}

/** Shifts heading levels so the top level in the body is h2 (the page title is the h1). */
function normalizeHeadings(html: string): string {
  const levels = [...html.matchAll(/<h([1-6])\b/g)].map((m) => Number(m[1]));
  if (levels.length === 0) return html;
  const shift = Math.min(...levels) - 2;
  return html.replace(/<(\/?)h([1-6])\b/g, (_, slash: string, level: string) => {
    return `<${slash}h${Math.min(6, Number(level) - shift)}`;
  });
}

function headingText(html: string): string {
  return html
    .replace(/<[^>]+>/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

interface TocEntry {
  path: string;
  label: string;
  title?: string;
  children?: TocEntry[];
}

/** Page titles from toc.json, by path: "articles/8" → "Article 8. Registration". */
const pageTitles = new Map<string, string>();
(function collect(entries: TocEntry[]) {
  for (const entry of entries) {
    pageTitles.set(entry.path, entry.title ? `${entry.label}. ${entry.title}` : entry.label);
    collect(entry.children ?? []);
  }
})(JSON.parse(readFileSync(path.join(contentDir, "toc.json"), "utf8")).entries);

/**
 * Drops a heading in the body that repeats the page title, which the app shows above the body.
 * (On the old site, Literature Cited carried its title this way, under a header of "Preface".)
 */
function withoutRepeatedTitle(body: string, pagePath: string): string {
  const title = pageTitles.get(pagePath);
  return body.replace(/<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1>/, (heading, _level, text: string) =>
    headingText(text) === title ? "" : heading,
  );
}

/** Removes common indentation and blank lines. */
function tidy(html: string): string {
  const lines = html.split("\n").filter((line) => line.trim() !== "");
  const indent = Math.min(...lines.map((line) => /^ */.exec(line)![0].length));
  return lines.map((line) => line.slice(indent).trimEnd()).join("\n") + "\n";
}

function write(file: string, text: string) {
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, text);
}

// --- Pages -----------------------------------------------------------------------------------

let pageCount = 0;
for (const file of htmlFiles(path.join(legacyDir, "code"))) {
  const html = readFileSync(path.join(legacyDir, "code", file), "utf8");
  if (refreshTarget(html)) continue;
  const pagePath = path.dirname(file).replace(/^\.$/, "");
  const main = between(html, "<main>", "</main>");
  if (!main) throw new Error(`No <main> in ${file}`);

  let body: string;
  if (pagePath === "") {
    // Title page: the header holds the logo, the title, and the text under it. The logo and the
    // title come from the app; keep the rest. Its table of contents is generated from toc.json.
    const section = between(main, "<section>", "</section>") ?? "";
    body = section.replace(/<h1>[\s\S]*?<\/h1>/, "");
  } else {
    const article = between(main, "<article>", "</article>") ?? "";
    // Footnotes follow the article in a <footer>.
    const footer = between(main.slice(main.indexOf("</article>")), "<footer>", "</footer>") ?? "";
    body = normalizeHeadings(withoutRepeatedTitle(article, pagePath) + footer);
  }
  write(path.join(contentDir, pagePath, "index.html"), tidy(rewriteLinks(body)));
  pageCount++;
}

// --- Redirect stubs --------------------------------------------------------------------------

function redirectStub(target: string): string {
  const [pathname, fragment] = target.split("#");
  // A fragment on the requested URL (e.g. /code/articles/2/#article-2.1, a citation) wins over
  // the redirect's own. Meta refresh alone would drop it, so a script goes first.
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Moved</title>
<meta name="robots" content="noindex">
<link rel="canonical" href="${ORIGIN}${target}">
<script>location.replace(${JSON.stringify(pathname)} + (location.hash || ${JSON.stringify(fragment ? `#${fragment}` : "")}));</script>
<meta http-equiv="refresh" content="0; url=${target}">
</head>
<body>
<p>This page has moved to <a href="${target}">${ORIGIN}${target}</a>.</p>
</body>
</html>
`;
}

let stubCount = 0;
// Moved Code pages, e.g. /code/chapters/2/ and /code/articles/1/.
for (const page of codeRedirects.keys()) {
  write(
    path.join(publicDir, "code", page, "index.html"),
    redirectStub(currentUrl(`/code/${page}`)),
  );
  stubCount++;
}
// Pages of the site before /code/ existed, e.g. /art8.html.
for (const file of readdirSync(legacyDir).filter((name) => name.endsWith(".html"))) {
  const target = refreshTarget(readFileSync(path.join(legacyDir, file), "utf8"));
  if (!target) continue;
  write(path.join(publicDir, file), redirectStub(currentUrl(target)));
  stubCount++;
}

console.log(
  `Wrote ${pageCount} pages to ${contentDir} and ${stubCount} redirects to ${publicDir}.`,
);
