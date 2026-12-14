import { isWebUrl, type PersonName, type Publication } from "@ispn/regnum-schema";
import { sites } from "@ispn/ui";
import type {
  BreadcrumbList,
  CreativeWork,
  CreativeWorkLeaf,
  Organization,
  Person,
  SearchAction,
  Thing,
  ThingLeaf,
  WebSite,
  WithActionConstraints,
} from "schema-dts";
import { personName, plainText, recordPath, type RegNumRecord } from "./records";

/**
 * schema.org structured data (JSON-LD) for search engines; pages render it with <JsonLd>. Nodes
 * refer to each other by @id. The Society is the same node as on phylonames.org. Nodes are typed
 * with schema-dts.
 */

/**
 * schema.org's TaxonName, which is still pending, so schema-dts doesn't have it: a Thing, with
 * the authorship and sources of a creative work.
 */
export type TaxonName = Omit<ThingLeaf, "@type"> &
  Pick<CreativeWorkLeaf, "author" | "isBasedOn" | "isPartOf"> & { "@type": "TaxonName" };

/** A node this site describes. */
export type Node = Thing | TaxonName;

export const ORIGIN = sites.phyloregnum.origin;
const SOCIETY = sites.phylonames.origin;

export function absolute(path: string): string {
  return new URL(path, ORIGIN).toString();
}

export const ORGANIZATION_ID = `${SOCIETY}/#organization`;
export const WEBSITE_ID = `${ORIGIN}/#website`;

export const ORGANIZATION: Organization = {
  "@type": "Organization",
  "@id": ORGANIZATION_ID,
  name: sites.phylonames.fullName,
  alternateName: "ISPN",
  url: `${SOCIETY}/`,
  logo: `${SOCIETY}/logo.png`,
};

const SEARCH: WithActionConstraints<SearchAction> = {
  "@type": "SearchAction",
  target: { "@type": "EntryPoint", urlTemplate: `${ORIGIN}/search?q={search_term_string}` },
  "query-input": "required name=search_term_string",
};

/** The site, with its search, so search engines can offer a search box for it. */
export const WEBSITE: WebSite = {
  "@type": "WebSite",
  "@id": WEBSITE_ID,
  name: sites.phyloregnum.name,
  alternateName: sites.phyloregnum.fullName,
  url: absolute("/"),
  image: absolute("/logo.png"),
  publisher: { "@id": ORGANIZATION_ID },
  inLanguage: "en",
  potentialAction: SEARCH,
};

/** A breadcrumb trail; every step but the last (the current page) has a path. */
export function breadcrumbs(items: { name: string; path?: string }[]): BreadcrumbList {
  return {
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: item.name,
      ...(item.path ? { item: absolute(item.path) } : {}),
    })),
  };
}

const person = (p: PersonName): Person => ({
  "@type": "Person",
  name: personName(p),
  familyName: p.family,
  ...(p.given ? { givenName: p.given } : {}),
});

const WORK_TYPES = {
  article: "ScholarlyArticle",
  chapter: "Chapter",
  book: "Book",
  thesis: "Thesis",
  decision: "CreativeWork",
  other: "CreativeWork",
} as const satisfies Record<Publication["type"], string>;

/**
 * ISBNs or ISSNs as schema.org wants them, one per value, without the form they're for:
 * "2815-9233 (print), 2815-9241 (online)" becomes ["2815-9233", "2815-9241"].
 */
function standardNumbers(value: string | undefined): string | string[] | undefined {
  const numbers = (value ?? "")
    .split(",")
    .map((n) => n.replace(/\(.*?\)/g, "").trim())
    .filter(Boolean);
  return numbers.length > 1 ? numbers : numbers[0];
}

/**
 * The work a publication is part of: a chapter's book, with its ISBN, or an article's journal,
 * with its ISSN. schema.org gives ISBNs to books and ISSNs to periodicals, not to their parts.
 */
function container(p: Publication): Pick<CreativeWorkLeaf, "isPartOf"> {
  if (p.type === "chapter" && (p.bookTitle || p.isbn)) {
    const isbn = standardNumbers(p.isbn);
    return {
      isPartOf: {
        "@type": "Book",
        ...(p.bookTitle ? { name: plainText(p.bookTitle) } : {}),
        ...(isbn ? { isbn } : {}),
      },
    };
  }
  if (p.type === "article" && (p.journal || p.issn)) {
    const issn = standardNumbers(p.issn);
    return {
      isPartOf: {
        "@type": "Periodical",
        ...(p.journal ? { name: plainText(p.journal) } : {}),
        ...(issn ? { issn } : {}),
      },
    };
  }
  return p.bookTitle ? { isPartOf: { "@type": "Book", name: plainText(p.bookTitle) } } : {};
}

function creativeWork(p: Publication): CreativeWork {
  const isbn = p.type === "book" ? standardNumbers(p.isbn) : undefined;
  return {
    "@type": WORK_TYPES[p.type],
    ...(p.title ? { name: plainText(p.title) } : {}),
    ...(p.authors.length ? { author: p.authors.map(person) } : {}),
    ...(p.date ? { datePublished: p.date } : {}),
    ...container(p),
    ...(isbn ? { isbn } : {}),
    ...(p.doi
      ? { sameAs: `https://doi.org/${p.doi}` }
      : p.url && isWebUrl(p.url)
        ? { url: p.url }
        : {}),
  };
}

/**
 * A registered name as a schema.org TaxonName; `sameAs`, the pages of its records in taxonomic
 * databases.
 */
export function taxonName(record: RegNumRecord, sameAs: string[] = []): TaxonName {
  const url = absolute(recordPath(record));
  const { registration } = record;
  return {
    "@type": "TaxonName",
    "@id": absolute(`/names/${record.number}`),
    name: record.name,
    url,
    identifier: [
      {
        "@type": "PropertyValue",
        propertyID: "RegNum registration number",
        value: String(record.number),
      },
      { "@type": "PropertyValue", propertyID: "RegNum UUID", value: registration.id },
    ],
    ...(registration.definitionalAuthors.length
      ? { author: registration.definitionalAuthors.map(person) }
      : {}),
    ...(registration.definition.text
      ? { description: plainText(registration.definition.text) }
      : {}),
    ...(registration.publication ? { isBasedOn: creativeWork(registration.publication) } : {}),
    ...(sameAs.length ? { sameAs } : {}),
    isPartOf: { "@id": WEBSITE_ID },
  };
}
