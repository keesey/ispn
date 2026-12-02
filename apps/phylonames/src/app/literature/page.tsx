import { css, cx } from "@ispn/ui/css";
import { container, prose } from "@ispn/ui/recipes";
import type { Metadata } from "next";
import { CitationEntry } from "@/components/CitationEntry";
import { getLiterature } from "@/lib/literature";
import { inlineMarkdown, readSocietyPage } from "@/lib/society";
import { pageMetadata } from "@/lib/pageMetadata";

interface LiteratureData {
  byline?: string;
}

export function generateMetadata(): Metadata {
  const { data } = readSocietyPage<LiteratureData>("literature");
  return pageMetadata({ title: data.title, description: data.description, path: "/literature" });
}

const styles = {
  page: css({ paddingBlock: "12" }),
  intro: css({
    display: "grid",
    gridTemplateColumns: { base: "1fr", lg: "minmax(0, 1fr) 20rem" },
    gap: { base: "8", lg: "12" },
    alignItems: "start",
  }),
  header: css({ marginBottom: "6" }),
  eyebrow: css({ textStyle: "eyebrow", color: "brand" }),
  title: css({ marginTop: "2", textStyle: "title", color: "heading" }),
  byline: css({ marginTop: "2", color: "text.muted" }),
  // The categories, as a table of contents.
  contents: css({
    padding: "5",
    border: "1px solid {colors.border}",
    borderRadius: "card",
    background: "surface.raised",
    fontSize: "sm",
    lg: { position: "sticky", top: "4" },
    "& h2": {
      marginBottom: "3",
      color: "text.muted",
      fontSize: "xs",
      fontWeight: "700",
      letterSpacing: "0.06em",
      textTransform: "uppercase",
    },
    "& ol": { margin: "0", padding: "0", listStyle: "none" },
    "& li + li": { marginTop: "1" },
    "& a": {
      display: "flex",
      justifyContent: "space-between",
      gap: "3",
      paddingBlock: "1",
      textDecoration: "none",
      _hover: { textDecoration: "underline" },
    },
  }),
  count: css({ color: "text.muted", fontVariantNumeric: "tabular-nums" }),
  category: css({
    maxWidth: "measure",
    marginTop: "14",
    scrollMarginTop: "6",
    "& > h2": {
      marginBottom: "4",
      paddingBottom: "2",
      borderBottom: "1px solid {colors.border}",
      color: "heading",
      fontFamily: "serif",
      fontSize: "2xl",
      fontWeight: "600",
    },
  }),
  // One citation per item, with a hanging indent.
  citations: css({
    margin: "0",
    padding: "0",
    listStyle: "none",
    fontFamily: "serif",
    fontSize: "md",
    lineHeight: "1.55",
    "& > li": { paddingLeft: "6", textIndent: "-6", overflowWrap: "anywhere" },
    "& > li + li": { marginTop: "3" },
  }),
};

export default function LiteraturePage() {
  const { data, html } = readSocietyPage<LiteratureData>("literature");
  const categories = getLiterature();

  return (
    <div className={cx(container(), styles.page)}>
      <div className={styles.intro}>
        <div>
          <header className={styles.header}>
            <p className={styles.eyebrow}>Literature</p>
            <h1 className={styles.title}>{data.title}</h1>
            {data.byline && <p className={styles.byline}>{data.byline}</p>}
          </header>
          <div className={prose()} dangerouslySetInnerHTML={{ __html: html }} />
        </div>
        <nav className={styles.contents} aria-labelledby="literature-contents">
          <h2 id="literature-contents">Categories</h2>
          <ol>
            {categories.map((category) => (
              <li key={category.id}>
                <a href={`#${category.id}`}>
                  <span dangerouslySetInnerHTML={{ __html: inlineMarkdown(category.title) }} />
                  <span className={styles.count}>{category.citations.length}</span>
                </a>
              </li>
            ))}
          </ol>
        </nav>
      </div>

      {/* Each category keeps its id from the old site, e.g. /literature#species. */}
      {categories.map((category) => (
        <section key={category.id} id={category.id} className={styles.category}>
          <h2 dangerouslySetInnerHTML={{ __html: inlineMarkdown(category.title) }} />
          <ul className={styles.citations}>
            {category.citations.map((citation, i) => (
              <li key={i}>
                <CitationEntry citation={citation} />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
