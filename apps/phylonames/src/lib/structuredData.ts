import { sites } from "@ispn/ui";

/**
 * schema.org structured data (JSON-LD) for search engines. Pages render it with <JsonLd>.
 * Nodes refer to each other by @id, so the organization and the Code are described once and
 * pointed to elsewhere.
 */
export type Thing = Record<string, unknown>;

export const ORIGIN = sites.phylonames.origin;

/** An absolute URL on phylonames.org. */
export function absolute(path: string): string {
  return new URL(path, ORIGIN).toString();
}

export const ORGANIZATION_ID = `${ORIGIN}/#organization`;
export const WEBSITE_ID = `${ORIGIN}/#website`;
export const CODE_ID = `${ORIGIN}/code#book`;

/** Plain text from inline Markdown or HTML: names and headlines take no markup. */
export function plainText(source: string): string {
  return source
    .replace(/<[^>]+>/g, "")
    .replace(/(^|[^\w*])[_*]+|[_*]+(?=[^\w*]|$)/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

export function organization(): Thing {
  return {
    "@type": "Organization",
    "@id": ORGANIZATION_ID,
    name: sites.phylonames.fullName,
    alternateName: "ISPN",
    url: absolute("/"),
    logo: absolute("/logo.png"),
    description:
      "The International Society for Phylogenetic Nomenclature encourages the development and use of phylogenetic nomenclature and oversees the implementation of a code of rules to govern it, the PhyloCode.",
    // Who to contact about the site. (schema.org has no SiteContact type; a ContactPoint on the
    // organization is the standard form.)
    contactPoint: {
      "@type": "ContactPoint",
      contactType: "webmaster",
      name: "Mike Keesey",
      email: "keesey+phylonames@gmail.com",
      availableLanguage: "en",
    },
  };
}

export function website(): Thing {
  return {
    "@type": "WebSite",
    "@id": WEBSITE_ID,
    name: sites.phylonames.fullName,
    alternateName: "ISPN",
    url: absolute("/"),
    publisher: { "@id": ORGANIZATION_ID },
    inLanguage: "en",
  };
}

/** The PhyloCode as a book: the web version, with the printed edition as the same work. */
export function codeBook(title: string, shortTitle: string, authors: string[]): Thing {
  return {
    "@type": "Book",
    "@id": CODE_ID,
    name: title,
    alternateName: shortTitle,
    url: absolute("/code"),
    author: authors.map((name) => ({ "@type": "Person", name })),
    publisher: { "@id": ORGANIZATION_ID },
    bookEdition: "Version 6",
    // Ratified by the Committee on Phylogenetic Nomenclature.
    datePublished: "2019-01-20",
    inLanguage: "en",
    // The printed edition (CRC Press, 2020).
    sameAs: "https://doi.org/10.1201/9780429446320",
  };
}

/**
 * A breadcrumb trail. Every item needs a URL except the last (the current page), so steps
 * without a page of their own (e.g. a chapter of the Code) are left out.
 */
export function breadcrumbs(items: { name: string; path?: string }[]): Thing {
  const listed = items.filter((item, i) => item.path || i === items.length - 1);
  return {
    "@type": "BreadcrumbList",
    itemListElement: listed.map((item, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: item.name,
      ...(item.path ? { item: absolute(item.path) } : {}),
    })),
  };
}
