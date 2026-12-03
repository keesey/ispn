/**
 * Reads a legacy RegNum record fragment (as saved by regnum-fetch) into labelled values, without
 * interpreting them: "Registration Number" → "4", "Definitional Citation" → an accordion of
 * fields, and so on. regnum-parse turns these into snapshot records.
 */
import {
  byClass,
  byId,
  byTag,
  find,
  findAll,
  isElement,
  markdown,
  parseHtml,
  text,
  type HtmlElement,
} from "./html.ts";

/** One collapsible item (a citation, a specifier, a phylogeny): its heading and its fields. */
export interface RawAccordion {
  summary: string;
  fields: Record<string, RawValue>;
  /** Body text that isn't in a labelled field. */
  body?: string;
}

export type RawValue = string | string[] | RawAccordion[];

export interface RawRecord {
  name: string;
  /** Values from the "Clade Name" and "Definition Type & Specifiers" tabs, by label. */
  fields: Record<string, RawValue>;
  /** Sections of the "Definition" tab, by heading. */
  definition: Record<string, RawValue>;
}

const label = (element: HtmlElement) => text(element).replace(/:\s*$/, "").trim();

/** The nearest enclosing element with this tag. */
function closest(element: HtmlElement, tag: string): HtmlElement | undefined {
  for (let e = element.parent; e; e = e.parent) if (e.tag === tag) return e;
  return undefined;
}

function items(list: HtmlElement): string[] {
  return findAll(list, byTag("li")).map(markdown).filter(Boolean);
}

function accordion(element: HtmlElement): RawAccordion[] {
  const result: RawAccordion[] = [];
  const children = element.children.filter(isElement);
  for (let i = 0; i < children.length; i++) {
    const heading = children[i]!;
    if (heading.tag !== "h3") continue;
    const panel = children[i + 1]?.tag === "div" ? children[i + 1] : undefined;
    const item: RawAccordion = {
      summary: markdown(heading)
        .replace(/^\u00a0\s*/, "")
        .trim(),
      fields: {},
    };
    if (panel) {
      for (const cell of findAll(panel, byTag("td"))) {
        const bold = find(cell, (e) => e.tag === "span" && /bold/.test(e.attrs.style ?? ""));
        if (!bold) continue;
        const key = label(bold);
        item.fields[key] = cellValue(cell, bold);
      }
      if (!Object.keys(item.fields).length) item.body = markdown(panel);
    }
    result.push(item);
  }
  return result;
}

/** A cell's value, leaving out its label (`skip`). */
function cellValue(cell: HtmlElement, skip?: HtmlElement): RawValue {
  const accordions = findAll(cell, byClass("accordion"));
  if (accordions.length) return accordions.flatMap(accordion);
  const list = find(cell, byTag("ul"));
  if (list) return items(list);
  return markdown(skip ? without(cell, skip) : cell);
}

/** A copy of an element with one descendant left out. */
function without(element: HtmlElement, target: HtmlElement): HtmlElement {
  return {
    ...element,
    children: element.children
      .filter((child) => child !== target)
      .map((child) => (isElement(child) ? without(child, target) : child)),
  };
}

/**
 * Label cells (td.name) and value cells alternate through a tab's table, sometimes with two
 * labels in one row and their two values in the next.
 */
function tabFields(tab: HtmlElement | undefined): Record<string, RawValue> {
  const fields: Record<string, RawValue> = {};
  if (!tab) return fields;
  const table = find(tab, byTag("table"));
  if (!table) return fields;
  const cells = findAll(table, (e) => e.tag === "td" && closest(e, "table") === table);
  let pending: string[] = [];
  let next = 0;
  let lastWasLabel = false;
  for (const cell of cells) {
    if (byClass("name")(cell)) {
      if (!lastWasLabel) {
        pending = [];
        next = 0;
      }
      pending.push(label(cell));
      lastWasLabel = true;
      continue;
    }
    lastWasLabel = false;
    const key = pending[Math.min(next, pending.length - 1)];
    next++;
    if (!key) continue;
    const value = cellValue(cell);
    if (value === "" || (Array.isArray(value) && !value.length)) {
      fields[key] ??= value;
      continue;
    }
    const existing = fields[key];
    fields[key] =
      existing === undefined || existing === "" || (Array.isArray(existing) && !existing.length)
        ? value
        : (([] as unknown[]).concat(existing, value).filter(Boolean) as RawValue);
  }
  return fields;
}

/** The Definition tab: each h2 and what follows it, up to the next h2. */
function definitionSections(tab: HtmlElement | undefined): Record<string, RawValue> {
  const sections: Record<string, RawValue> = {};
  if (!tab) return sections;
  let key: string | undefined;
  let parts: HtmlElement[] = [];
  const flush = () => {
    if (!key) return;
    const accordions = parts.filter(byClass("accordion"));
    sections[key] = accordions.length
      ? accordions.flatMap(accordion)
      : parts.map(markdown).filter(Boolean).join("\n\n");
  };
  for (const child of tab.children) {
    if (!isElement(child)) continue;
    if (child.tag === "h2") {
      flush();
      key = label(child);
      parts = [];
    } else {
      parts.push(child);
    }
  }
  flush();
  return sections;
}

export function readRawRecord(html: string): RawRecord {
  const root = parseHtml(html);
  const name = text(find(root, byId("clade-name")) ?? root);
  return {
    name,
    fields: {
      ...tabFields(find(root, byId("name-tab-div"))),
      ...tabFields(find(root, byId("type-tab-div"))),
    },
    definition: definitionSections(find(root, byId("definition-tab-div"))),
  };
}
