import type { ReactNode } from "react";
import { css, cx } from "../styled-system/css";
import { container } from "../styled-system/recipes";
import { CladeMark } from "./Logo";
import { hrefFrom, sites, SUPPORT_EMAIL, type SiteKey } from "./sites";

export interface SiteFooterProps {
  site: SiteKey;
  /** Inline text between the copyright and the support address, separated by bullets, e.g. RegNum's data license. */
  children?: ReactNode;
}

const styles = {
  footer: css({
    marginTop: "16",
    borderTop: "1px solid {colors.border}",
    background: "surface.raised",
    color: "text.muted",
    fontSize: "sm",
    "@media print": { display: "none" },
  }),
  inner: css({
    display: "flex",
    flexWrap: { base: "wrap", lg: "nowrap" },
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: "6",
    columnGap: "12",
    paddingBlock: "8",
  }),
  org: css({
    display: "flex",
    gap: "3",
    // On desktop, as wide as the links beside it allow (less the column gap).
    maxWidth: { base: "md", lg: "none" },
    flex: { lg: "1" },
    "& p": { margin: "0" },
  }),
  mark: css({ width: "8", flex: "none" }),
  name: css({ color: "heading", fontWeight: "600" }),
  links: css({
    display: "flex",
    flexWrap: "wrap",
    gap: "2",
    columnGap: "6",
    flex: "none",
    margin: "0",
    padding: "0",
    listStyle: "none",
  }),
};

export function SiteFooter({ site, children }: SiteFooterProps) {
  const year = new Date().getFullYear();
  return (
    <footer className={styles.footer}>
      <div className={cx(container(), styles.inner)}>
        <div className={styles.org}>
          <CladeMark className={styles.mark} />
          <div>
            <p className={styles.name}>{sites.phylonames.fullName}</p>
            <p>
              © {year} <abbr title="International Society for Phylogenetic Nomenclature">ISPN</abbr>
              {children ? <> • {children}</> : null}
              {" • "}Problems? Contact <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>
            </p>
          </div>
        </div>
        <ul className={styles.links}>
          <li>
            <a href={hrefFrom(site, "phylonames", "/")}>
              <abbr title="International Society for Phylogenetic Nomenclature">ISPN</abbr>
            </a>
          </li>
          <li>
            <a href={hrefFrom(site, "phylonames", "/code")}>PhyloCode</a>
          </li>
          <li>
            <a href={hrefFrom(site, "phyloregnum", "/")}>RegNum</a>
          </li>
          <li>
            <a href="https://mapress.com/bpn">
              <abbr title="Bulletin of Phylogenetic Nomenclature">Bulletin</abbr>
            </a>
          </li>
          <li>
            <a
              href="https://doi.org/10.1201/9780429446276"
              title="Phylonyms: A Companion to the PhyloCode"
            >
              Phylonyms
            </a>
          </li>
        </ul>
      </div>
    </footer>
  );
}
