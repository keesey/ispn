import type { ComponentType, ReactNode } from "react";
import { css, cx } from "../styled-system/css";
import { container } from "../styled-system/recipes";
import { CompactMenu } from "./CompactMenu";
import { CladeMark, RegNumMark } from "./Logo";
import { hrefFrom, navItemForPath, navs, sites, type NavKey, type SiteKey } from "./sites";
import { cladeBand } from "./theme/band";

export interface LinkProps {
  href: string;
  className?: string;
  children?: ReactNode;
  "aria-current"?: "page" | "true";
}

/** Renders links within the current site. Pass Next.js `Link` for client-side navigation. */
export type LinkComponent = ComponentType<LinkProps> | "a";

export interface SiteHeaderProps {
  site: SiteKey;
  /** Section of the site the page belongs to; marked as current in the navigation. */
  current?: NavKey;
  /**
   * The current path, e.g. from Next.js's usePathname(). Used to find the current section when
   * `current` is not given, and to tell a section's own page from the pages below it.
   */
  pathname?: string;
  linkComponent?: LinkComponent;
}

const styles = {
  header: css({
    position: "relative",
    background: "brand.dark",
    color: "onBrand",
    _after: { content: '""', display: "block", height: "1", background: cladeBand },
    "@media print": { display: "none" },
  }),
  skipLink: css({
    position: "absolute",
    left: "4",
    top: "-24",
    zIndex: "10",
    paddingInline: "4",
    paddingBlock: "2",
    background: "surface",
    color: "link",
    fontWeight: "600",
    _focus: { top: "4" },
  }),
  inner: css({
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "6",
    minHeight: "16",
  }),
  brand: css({
    display: "flex",
    alignItems: "center",
    gap: "3",
    color: "inherit",
    textDecoration: "none",
    _visited: { color: "inherit" },
    _hover: { color: "inherit" },
  }),
  // As tall as the name and tagline beside it, so its top and bottom line up with theirs; as tall
  // as the name alone where the tagline is hidden.
  mark: css({
    flex: "none",
    width: "auto",
    height: { base: "7", sm: "11", lg: "7", xl: "11" },
  }),
  name: css({
    fontFamily: "display",
    fontSize: "2xl",
    fontStyle: "italic",
    lineHeight: "1",
  }),
  tagline: css({
    // Hidden on phones, and on narrow desktops where the full navigation needs the room.
    display: { base: "none", sm: "block", lg: "none", xl: "block" },
    marginTop: "0.5",
    color: "onBrand.accent",
    fontFamily: "sans",
    fontSize: "xs",
    letterSpacing: "0.02em",
  }),
  list: css({
    display: "flex",
    flexWrap: "wrap",
    gap: "1",
    margin: "0",
    padding: "0",
    listStyle: "none",
  }),
  link: css({
    display: "block",
    paddingInline: "3",
    paddingBlock: "2",
    borderRadius: "control",
    color: "onBrand",
    fontSize: "ui",
    fontWeight: "500",
    textDecoration: "none",
    _visited: { color: "onBrand" },
    _hover: { background: "white/10", color: "onBrand" },
    _focusVisible: { outlineColor: "onBrand.accent" },
    "&[aria-current]": {
      borderRadius: "0",
      color: "onBrand.accent",
      boxShadow: "inset 0 -2px 0 {colors.onBrand.accent}",
    },
  }),
  fullNav: css({ display: { base: "none", lg: "block" } }),
  compactNav: css({
    display: { base: "block", lg: "none" },
    "& > details > summary": {
      paddingInline: "3",
      paddingBlock: "2",
      borderWidth: "1px",
      borderStyle: "solid",
      borderColor: "white/40",
      borderRadius: "control",
      cursor: "pointer",
      fontSize: "ui",
      fontWeight: "500",
      listStyle: "none",
    },
    "& > details > summary::-webkit-details-marker": { display: "none" },
    "& > details[open] > summary": { background: "white/10" },
  }),
  compactList: css({
    position: "absolute",
    top: "100%",
    left: "0",
    right: "0",
    zIndex: "5",
    flexDirection: "column",
    paddingInline: "6",
    paddingTop: "2",
    paddingBottom: "4",
    background: "brand.dark",
    boxShadow: "0 8px 16px rgb(4 41 61 / 0.25)",
  }),
};

export function SiteHeader({
  site,
  current,
  pathname,
  linkComponent: Link = "a",
}: SiteHeaderProps) {
  const info = sites[site];
  const found = pathname === undefined ? undefined : navItemForPath(site, pathname);
  const currentKey = current ?? found?.key;
  // "page" on the section's own page; "true" on a page within it (e.g. an article of the Code).
  const currentValue = found?.key === currentKey && found?.exact === false ? "true" : "page";

  const items = navs[site].map((item) => {
    const props: LinkProps = {
      href: hrefFrom(site, item.site, item.path),
      className: styles.link,
      children: item.label,
      ...(item.key === currentKey ? { "aria-current": currentValue } : {}),
    };
    return <li key={item.key}>{item.site === site ? <Link {...props} /> : <a {...props} />}</li>;
  });

  return (
    <header className={styles.header}>
      <a className={styles.skipLink} href="#main">
        Skip to content
      </a>
      <div className={cx(container(), styles.inner)}>
        <Link href="/" className={styles.brand}>
          {site === "phyloregnum" ? (
            <RegNumMark className={styles.mark} />
          ) : (
            <CladeMark className={styles.mark} />
          )}
          <span>
            <abbr className={styles.name} title={info.fullName}>
              {info.name}
            </abbr>
            <span className={styles.tagline}>{info.tagline}</span>
          </span>
        </Link>
        <nav className={styles.fullNav} aria-label="Main">
          <ul className={styles.list}>{items}</ul>
        </nav>
        {/* The landmark is outside the menu, so it can be found while the menu is closed. Keyed by
            the path, so the menu is a new, closed one after each navigation: the header stays
            mounted across client-side navigation, and an open menu would cover the new page. */}
        <nav className={styles.compactNav} aria-label="Main">
          <CompactMenu key={pathname}>
            <ul className={cx(styles.list, styles.compactList)}>{items}</ul>
          </CompactMenu>
        </nav>
      </div>
    </header>
  );
}
