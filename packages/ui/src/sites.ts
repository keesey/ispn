export type SiteKey = "phylonames" | "phyloregnum";

export type NavKey =
  // phylonames.org
  | "about"
  | "membership"
  | "code"
  | "regnum"
  | "news"
  | "literature"
  | "events"
  | "documents"
  // phyloregnum.org
  | "names"
  | "search"
  | "guide"
  | "ispn"
  | "signIn";

export interface Site {
  /** Short name shown in the header. */
  name: string;
  /** Full name, for abbr titles and metadata. */
  fullName: string;
  /** Line shown under the name in the header. */
  tagline: string;
  origin: string;
}

export const sites: Record<SiteKey, Site> = {
  phylonames: {
    name: "ISPN",
    fullName: "International Society for Phylogenetic Nomenclature",
    tagline: "International Society for Phylogenetic Nomenclature",
    origin: "https://www.phylonames.org",
  },
  phyloregnum: {
    name: "RegNum",
    fullName: "RegNum: Registration Database of Phylogenetic Names",
    tagline: "Registration database of the PhyloCode",
    origin: "https://www.phyloregnum.org",
  },
};

export interface NavItem {
  key: NavKey;
  label: string;
  /** The site the page is on. */
  site: SiteKey;
  /** Path on that site. */
  path: string;
  /** A full URL instead, for a page outside both sites. */
  href?: string;
}

/** Each site's main navigation, in display order. */
export const navs: Record<SiteKey, readonly NavItem[]> = {
  phylonames: [
    { key: "about", label: "About", site: "phylonames", path: "/about" },
    { key: "membership", label: "Join", site: "phylonames", path: "/membership" },
    { key: "code", label: "PhyloCode", site: "phylonames", path: "/code" },
    { key: "regnum", label: "RegNum", site: "phyloregnum", path: "/" },
    { key: "news", label: "News", site: "phylonames", path: "/news" },
    { key: "literature", label: "Literature", site: "phylonames", path: "/literature" },
    { key: "events", label: "Events", site: "phylonames", path: "/events" },
    { key: "documents", label: "Documents", site: "phylonames", path: "/documents" },
  ],
  phyloregnum: [
    { key: "names", label: "Names", site: "phyloregnum", path: "/names" },
    { key: "search", label: "Search", site: "phyloregnum", path: "/search" },
    { key: "guide", label: "Guide", site: "phyloregnum", path: "/guide" },
    { key: "code", label: "PhyloCode", site: "phylonames", path: "/code" },
    { key: "ispn", label: "ISPN", site: "phylonames", path: "/" },
    // Accounts are still on the current RegNum application until they move here.
    {
      key: "signIn",
      label: "Sign In",
      site: "phyloregnum",
      path: "/login",
      href: "https://www.phyloregnum.org/login",
    },
  ],
};

/**
 * The item of a site's navigation that a path falls under: /code/articles/8 is under "code" on
 * phylonames. `exact` is true on the item's own page (/code) rather than below it.
 */
export function navItemForPath(
  site: SiteKey,
  pathname: string,
): { key: NavKey; exact: boolean } | undefined {
  const path = pathname.replace(/\/+$/, "") || "/";
  for (const item of navs[site]) {
    if (item.site !== site || item.href) continue;
    if (path === item.path) return { key: item.key, exact: true };
    // An item at the site's root (RegNum on phyloregnum.org) covers the whole site.
    if (item.path === "/" || path.startsWith(`${item.path}/`))
      return { key: item.key, exact: false };
  }
  return undefined;
}

/** A path when the target is on the current site, otherwise an absolute URL. */
export function hrefFrom(current: SiteKey, target: SiteKey, path: string): string {
  return current === target ? path : sites[target].origin + path;
}
