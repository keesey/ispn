import type { PersonName, Publication } from "@ispn/regnum-schema";
import { sites } from "@ispn/ui";
import { personName, plainText, recordPath, type RegNumRecord } from "./records";

/**
 * schema.org structured data (JSON-LD) for search engines; pages render it with <JsonLd>. Nodes
 * refer to each other by @id. The Society is the same node as on phylonames.org.
 */
export type Thing = Record<string, unknown>;

export const ORIGIN = sites.phyloregnum.origin;
const SOCIETY = sites.phylonames.origin;

export function absolute(path: string): string {
  return new URL(path, ORIGIN).toString();
}

export const ORGANIZATION_ID = `${SOCIETY}/#organization`;
export const WEBSITE_ID = `${ORIGIN}/#website`;

export const ORGANIZATION: Thing = {
  "@type": "Organization",
  "@id": ORGANIZATION_ID,
  name: sites.phylonames.fullName,
  alternateName: "ISPN",
  url: `${SOCIETY}/`,
  logo: `${SOCIETY}/logo.png`,
};

/** The site, with its search, so search engines can offer a search box for it. */
export const WEBSITE: Thing = {
  "@type": "WebSite",
  "@id": WEBSITE_ID,
  name: sites.phyloregnum.name,
  alternateName: sites.phyloregnum.fullName,
  url: absolute("/"),
  image: absolute("/logo.png"),
  publisher: { "@id": ORGANIZATION_ID },
  inLanguage: "en",
  potentialAction: {
    "@type": "SearchAction",
    target: { "@type": "EntryPoint", urlTemplate: `${ORIGIN}/search?q={search_term_string}` },
    "query-input": "required name=search_term_string",
  },
};

/** A breadcrumb trail; every step but the last (the current page) has a path. */
export function breadcrumbs(items: { name: string; path?: string }[]): Thing {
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

const person = (p: PersonName): Thing => ({
  "@type": "Person",
  name: personName(p),
  familyName: p.family,
  ...(p.given ? { givenName: p.given } : {}),
});

const WORK_TYPES: Record<Publication["type"], string> = {
  article: "ScholarlyArticle",
  chapter: "Chapter",
  book: "Book",
  thesis: "Thesis",
  decision: "CreativeWork",
  other: "CreativeWork",
};

function creativeWork(p: Publication): Thing {
  return {
    "@type": WORK_TYPES[p.type],
    ...(p.title ? { name: plainText(p.title) } : {}),
    ...(p.authors.length ? { author: p.authors.map(person) } : {}),
    ...(p.date ? { datePublished: p.date } : {}),
    ...(p.bookTitle ? { isPartOf: { "@type": "Book", name: plainText(p.bookTitle) } } : {}),
    ...(p.doi ? { sameAs: `https://doi.org/${p.doi}` } : p.url ? { url: p.url } : {}),
  };
}

/** A registered name as a schema.org TaxonName. */
export function taxonName(record: RegNumRecord): Thing {
  const url = absolute(recordPath(record));
  const { registration } = record;
  return {
    "@type": "TaxonName",
    "@id": `${url}#name`,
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
