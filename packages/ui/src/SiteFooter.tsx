import type { ReactNode } from "react";
import { CladeMark } from "./Logo";
import { hrefFrom, sites, type SiteKey } from "./sites";

export interface SiteFooterProps {
  site: SiteKey;
  /** Extra content, such as a data license line on RegNum. */
  children?: ReactNode;
}

export function SiteFooter({ site, children }: SiteFooterProps) {
  const year = new Date().getFullYear();
  return (
    <footer className="ispn-footer">
      <div className="ispn-container ispn-footer__inner">
        <div className="ispn-footer__org">
          <CladeMark />
          <div>
            <p className="ispn-footer__name">{sites.phylonames.fullName}</p>
            <p>
              © {year} ISPN · <a href="mailto:webmaster@phylonames.org">webmaster@phylonames.org</a>
            </p>
            {children}
          </div>
        </div>
        <ul className="ispn-footer__links">
          <li>
            <a href={hrefFrom(site, "phylonames", "/")}>phylonames.org</a>
          </li>
          <li>
            <a href={hrefFrom(site, "phylonames", "/code/")}>PhyloCode</a>
          </li>
          <li>
            <a href={hrefFrom(site, "phyloregnum", "/")}>RegNum</a>
          </li>
        </ul>
      </div>
    </footer>
  );
}
