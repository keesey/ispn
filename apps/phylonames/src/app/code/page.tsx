import { css, cx } from "@ispn/ui/css";
import { container } from "@ispn/ui/recipes";
import type { Metadata } from "next";
import { codeHref, toc, type TocEntry } from "@/lib/code";

export const metadata: Metadata = {
  title: `${toc.title} (${toc.shortTitle})`,
  authors: toc.authors.map((name) => ({ name })),
};

const styles = {
  page: css({ paddingBlock: "12" }),
  header: css({
    maxWidth: "measure",
    marginBottom: "10",
    "& > *": { marginBlock: "0" },
    "& > * + *": { marginTop: "3" },
  }),
  eyebrow: css({ textStyle: "eyebrow", color: "brand" }),
  title: css({ textStyle: "title", color: "heading" }),
  byline: css({ color: "text.muted" }),
  contents: css({
    maxWidth: "measure",
    "& h2": { marginBottom: "4", color: "heading", fontFamily: "serif", fontSize: "2xl" },
    "& ul": { listStyle: "none", margin: "0", padding: "0" },
    "& ul ul": { paddingLeft: "6" },
    "& li": { marginTop: "1.5" },
    "& > ul > li": { marginTop: "3" },
    "& a": { textDecoration: "none", _hover: { textDecoration: "underline" } },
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
  return (
    <div className={cx(container(), styles.page)}>
      <header className={styles.header}>
        <p className={styles.eyebrow}>{toc.version}</p>
        <h1 className={styles.title}>
          <cite>{toc.title}</cite> (<cite>{toc.shortTitle}</cite>)
        </h1>
        <p className={styles.byline}>{toc.authors.join(" and ")}</p>
      </header>
      {/* id="toc" keeps the old /code#toc links working. */}
      <section id="toc" className={styles.contents}>
        <h2>Contents</h2>
        <Entries entries={toc.entries} />
      </section>
    </div>
  );
}
