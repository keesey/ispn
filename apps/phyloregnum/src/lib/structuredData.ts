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

function creativeWork(p: Publication): CreativeWork {
  return {
    "@type": WORK_TYPES[p.type],
    ...(p.title ? { name: plainText(p.title) } : {}),
    ...(p.authors.length ? { author: p.authors.map(person) } : {}),
    ...(p.date ? { datePublished: p.date } : {}),
    ...(p.bookTitle ? { isPartOf: { "@type": "Book", name: plainText(p.bookTitle) } } : {}),
    ...(p.doi
      ? { sameAs: `https://doi.org/${p.doi}` }
      : p.url && isWebUrl(p.url)
        ? { url: p.url }
        : {}),
  };
}

/** A registered name as a schema.org TaxonName. */
export function taxonName(record: RegNumRecord): TaxonName {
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
    isPartOf: { "@id": WEBSITE_ID },
  };
}
