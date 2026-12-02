import type { ComponentType, ReactNode } from "react";
import { CladeMark } from "./Logo";
import { hrefFrom, nav, sites, type NavKey, type SiteKey } from "./sites";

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
  linkComponent?: LinkComponent;
}

export function SiteHeader({ site, current, linkComponent: Link = "a" }: SiteHeaderProps) {
  const info = sites[site];

  const list = (
    <ul className="ispn-nav__list">
      {nav.map((item) => {
        const props: LinkProps = {
          href: hrefFrom(site, item.site, item.path),
          className: "ispn-nav__link",
          children: item.label,
          ...(item.key === current ? { "aria-current": "page" } : {}),
        };
        return (
          <li key={item.key}>{item.site === site ? <Link {...props} /> : <a {...props} />}</li>
        );
      })}
    </ul>
  );

  return (
    <header className="ispn-header">
      <a className="ispn-skip-link" href="#main">
        Skip to content
      </a>
      <div className="ispn-container ispn-header__inner">
        <Link href="/" className="ispn-brand">
          <CladeMark className="ispn-brand__mark" />
          <span>
            <abbr className="ispn-brand__name" title={info.fullName}>
              {info.name}
            </abbr>
            <span className="ispn-brand__tagline">{info.tagline}</span>
          </span>
        </Link>
        <nav className="ispn-nav ispn-nav--full" aria-label="Main">
          {list}
        </nav>
        <details className="ispn-nav ispn-nav--compact">
          <summary>Menu</summary>
          <nav aria-label="Main">{list}</nav>
        </details>
      </div>
    </header>
  );
}
