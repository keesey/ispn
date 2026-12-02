import { PhyloCodeLogo } from "@ispn/ui";
import { css, cx } from "@ispn/ui/css";
import { container, prose } from "@ispn/ui/recipes";
import type { Metadata } from "next";
import { codeText } from "@/components/code/codeText";
import { JsonLd } from "@/components/JsonLd";
import { codeHref, getToc, readErrataHtml, readPageHtml, type TocEntry } from "@/lib/code";
import { CODE_BOOK } from "@/lib/structuredData";
import { pageMetadata } from "@/lib/pageMetadata";

export function generateMetadata(): Metadata {
  const toc = getToc();
  return {
    ...pageMetadata({
      title: `${toc.title} (${toc.shortTitle})`,
      description: `The ${toc.title} (${toc.shortTitle}), by ${toc.authors.join(" and ")}: the rules for naming clades by their phylogenetic definitions.`,
      path: "/code",
    }),
    authors: toc.authors.map((name) => ({ name })),
  };
}

const styles = {
  page: css({ paddingBlock: "12" }),
  titlePage: css({
    display: "grid",
    gridTemplateColumns: { base: "1fr", lg: "minmax(0, 3fr) minmax(0, 2fr)" },
    gap: "10",
    alignItems: "start",
    marginBottom: "12",
  }),
  logo: css({ width: "full", maxWidth: "sm", justifySelf: "center", lg: { order: "1" } }),
  title: css({ marginBottom: "6", textStyle: "title", color: "heading" }),
  // Credits and the date of the web version.
  titleText: css({
    "& aside": { color: "text.muted", fontFamily: "sans", fontSize: "sm" },
    "& aside > * + *": { marginTop: "2" },
  }),
  contents: css({
    maxWidth: "measure",
    paddingTop: "10",
    borderTop: "1px solid {colors.border}",
    "& h2": { marginBottom: "4", color: "heading", fontFamily: "serif", fontSize: "2xl" },
    "& ul": { listStyle: "none", margin: "0", padding: "0" },
    "& ul ul": { paddingLeft: "6" },
    "& li": { marginTop: "1.5" },
    "& > ul > li": { marginTop: "3" },
    "& a": { textDecoration: "none", _hover: { textDecoration: "underline" } },
  }),
  errata: css({
    maxWidth: "measure",
    marginTop: "12",
    paddingTop: "10",
    borderTop: "1px solid {colors.border}",
    "& h2": { marginBottom: "4", color: "heading", fontFamily: "serif", fontSize: "2xl" },
  }),
};

function Entries({ entries }: { entries: TocEntry[] }) {
  return (
    <ul>
      {entries.map((entry) => {
        const text = (
          <>
            <strong>{entry.label}</strong>
            {entry.title ? `. ${entry.title}` : null}
          </>
        );
        return (
          <li key={entry.path}>
            {entry.redirect ? text : <a href={codeHref(entry.path)}>{text}</a>}
            {entry.children && <Entries entries={entry.children} />}
          </li>
        );
      })}
    </ul>
  );
}

export default function CodeHomePage() {
  const toc = getToc();
  return (
    <div className={cx(container(), styles.page)}>
      <JsonLd data={CODE_BOOK} />
      <div className={styles.titlePage}>
        <PhyloCodeLogo className={styles.logo} />
        <div>
          <h1 className={styles.title}>
            <cite>{toc.title}</cite> (<cite>{toc.shortTitle}</cite>)
          </h1>
          {/* Version, authors, ratification, credits: migrated from the old title page. */}
          <div
            className={cx(prose(), codeText, styles.titleText)}
            dangerouslySetInnerHTML={{ __html: readPageHtml("") }}
          />
        </div>
      </div>
      {/* id="toc" keeps the old /code#toc links working. */}
      <section id="toc" className={styles.contents}>
        <h2>Contents</h2>
        <Entries entries={toc.entries} />
      </section>
      <section id="errata" className={styles.errata}>
        <h2>Errata</h2>
        <div
          className={cx(prose(), codeText)}
          dangerouslySetInnerHTML={{ __html: readErrataHtml() }}
        />
      </section>
    </div>
  );
}
