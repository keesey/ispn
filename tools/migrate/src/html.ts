/**
 * A small, forgiving HTML parser for the legacy RegNum fragments: enough to walk their tables
 * and accordions without a dependency. Not a general HTML5 parser: it closes unclosed elements
 * when an ancestor closes, and ignores stray end tags.
 */

export interface HtmlElement {
  tag: string;
  attrs: Record<string, string>;
  children: HtmlNode[];
  parent?: HtmlElement;
}
export type HtmlNode = HtmlElement | string;

const VOID = new Set(["area", "br", "col", "embed", "hr", "img", "input", "link", "meta", "wbr"]);

const ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: "\u00a0",
  ndash: "–",
  mdash: "—",
};

export function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, code: string) => {
    if (code[0] === "#") {
      const n =
        code[1] === "x" || code[1] === "X" ? parseInt(code.slice(2), 16) : Number(code.slice(1));
      return Number.isFinite(n) ? String.fromCodePoint(n) : whole;
    }
    return ENTITIES[code.toLowerCase()] ?? whole;
  });
}

export function parseHtml(source: string): HtmlElement {
  const root: HtmlElement = { tag: "#root", attrs: {}, children: [] };
  let current = root;
  const pattern =
    /<!--[\s\S]*?-->|<(\/?)([a-zA-Z][\w-]*)((?:\s+[^\s=/>]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?)*)\s*(\/?)>|[^<]+|</g;
  for (const match of source.matchAll(pattern)) {
    const [token, closing, rawTag, rawAttrs, selfClosing] = match;
    if (token.startsWith("<!--")) continue;
    if (!rawTag) {
      current.children.push(decodeEntities(token));
      continue;
    }
    const tag = rawTag.toLowerCase();
    if (closing) {
      // Close up to the nearest open element with this tag; ignore the tag if none is open.
      for (let node: HtmlElement | undefined = current; node && node !== root; node = node.parent) {
        if (node.tag === tag) {
          current = node.parent ?? root;
          break;
        }
      }
      continue;
    }
    const attrs: Record<string, string> = {};
    for (const a of (rawAttrs ?? "").matchAll(
      /([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g,
    )) {
      attrs[a[1]!.toLowerCase()] = decodeEntities(a[2] ?? a[3] ?? a[4] ?? "");
    }
    const element: HtmlElement = { tag, attrs, children: [], parent: current };
    current.children.push(element);
    if (!VOID.has(tag) && !selfClosing) current = element;
  }
  return root;
}

export function isElement(node: HtmlNode | undefined): node is HtmlElement {
  return typeof node === "object";
}

/** Every descendant element, in document order. */
export function* descendants(element: HtmlElement): Generator<HtmlElement> {
  for (const child of element.children) {
    if (isElement(child)) {
      yield child;
      yield* descendants(child);
    }
  }
}

export function find(
  element: HtmlElement,
  test: (e: HtmlElement) => boolean,
): HtmlElement | undefined {
  for (const e of descendants(element)) if (test(e)) return e;
  return undefined;
}

export function findAll(element: HtmlElement, test: (e: HtmlElement) => boolean): HtmlElement[] {
  return [...descendants(element)].filter(test);
}

export const byId = (id: string) => (e: HtmlElement) => e.attrs.id === id;
export const byTag = (tag: string) => (e: HtmlElement) => e.tag === tag;
export const byClass = (name: string) => (e: HtmlElement) =>
  (e.attrs.class ?? "").split(/\s+/).includes(name);

/** Text content, with whitespace collapsed. */
export function text(node: HtmlNode): string {
  return rawText(node).replace(/\s+/g, " ").trim();
}

function rawText(node: HtmlNode): string {
  if (!isElement(node)) return node;
  if (node.tag === "br") return "\n";
  const inner = node.children.map(rawText).join("");
  return node.tag === "li" || node.tag === "p" ? ` ${inner} ` : inner;
}

/**
 * Text with italics kept as Markdown underscores (for taxon names), whitespace collapsed. Empty
 * <em></em> pairs, which the old site scattered through definitions, are dropped.
 */
export function markdown(node: HtmlNode): string {
  return markdownText(node).replace(/\s+/g, " ").trim();
}

function markdownText(node: HtmlNode): string {
  if (!isElement(node)) return node.replace(/[_*]/g, "\\$&");
  if (node.tag === "br") return " ";
  const inner = node.children.map(markdownText).join("");
  if (node.tag === "em" || node.tag === "i") {
    // Spaces just inside the tags go outside the underscores, or Markdown won't italicize.
    const trimmed = inner.trim();
    if (!trimmed) return inner;
    const before = /^\s/.test(inner) ? " " : "";
    const after = /\s$/.test(inner) ? " " : "";
    return `${before}_${trimmed}_${after}`;
  }
  if (node.tag === "a" && node.attrs.href && text(node) !== node.attrs.href) {
    return `[${inner.trim()}](${node.attrs.href})`;
  }
  return node.tag === "li" || node.tag === "p" ? ` ${inner} ` : inner;
}
