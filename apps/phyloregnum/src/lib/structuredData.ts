import type { SnapshotCitation, SnapshotPerson } from "@ispn/regnum-schema";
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

const person = (p: SnapshotPerson): Thing => ({
  "@type": "Person",
  name: personName(p),
  familyName: p.family,
  ...(p.given ? { givenName: p.given } : {}),
});

function creativeWork(citation: SnapshotCitation): Thing {
  const title = citation.sectionTitle ?? citation.title;
  return {
    "@type":
      citation.type === "Book" ? "Book" : citation.sectionTitle ? "Chapter" : "ScholarlyArticle",
    ...(title ? { name: plainText(title) } : {}),
    ...(citation.authors?.length ? { author: citation.authors.map(person) } : {}),
    ...(citation.year && /^\d{4}$/.test(citation.year) ? { datePublished: citation.year } : {}),
    ...(citation.sectionTitle && citation.title
      ? { isPartOf: { "@type": "Book", name: plainText(citation.title) } }
      : {}),
    ...(citation.doi
      ? { sameAs: `https://doi.org/${citation.doi}` }
      : citation.url
        ? { url: citation.url }
        : {}),
  };
}

/** A registered name as a schema.org TaxonName. */
export function taxonName(record: RegNumRecord): Thing {
  const url = absolute(recordPath(record));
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
      ...(record.uuid
        ? [{ "@type": "PropertyValue", propertyID: "RegNum UUID", value: record.uuid }]
        : []),
    ],
    ...(record.authors?.length ? { author: record.authors.map(person) } : {}),
    ...(record.definition ? { description: plainText(record.definition) } : {}),
    ...(record.citation ? { isBasedOn: creativeWork(record.citation) } : {}),
    isPartOf: { "@id": WEBSITE_ID },
  };
}
