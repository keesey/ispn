import { css, cx } from "@ispn/ui/css";
import { container } from "@ispn/ui/recipes";
import type { Metadata } from "next";
import { formatDate, listNews, newsHref, type NewsItem } from "@/lib/news";
import { inlineMarkdown } from "@/lib/society";
import { pageMetadata } from "@/lib/pageMetadata";

export const metadata: Metadata = pageMetadata({
  title: "News",
  description: "News about the International Society for Phylogenetic Nomenclature.",
  path: "/news",
});

const styles = {
  page: css({ paddingBlock: "12" }),
  header: css({ marginBottom: "4" }),
  eyebrow: css({ textStyle: "eyebrow", color: "brand" }),
  title: css({ marginTop: "2", textStyle: "title", color: "heading" }),
  year: css({
    maxWidth: "48rem",
    marginTop: "10",
    "& > h2": {
      position: "sticky",
      top: "0",
      zIndex: "1",
      paddingBlock: "2",
      background: "surface",
      borderBottom: "1px solid {colors.border}",
      color: "heading",
      fontFamily: "serif",
      fontSize: "2xl",
      fontWeight: "600",
    },
  }),
  list: css({ margin: "0", padding: "0", listStyle: "none" }),
  item: css({
    display: "grid",
    gridTemplateColumns: { base: "1fr", sm: "8rem 1fr" },
    columnGap: "6",
    rowGap: "1",
    paddingBlock: "5",
    borderBottom: "1px solid {colors.border}",
    scrollMarginTop: "16",
    _target: {
      background: "surface.tint",
      boxShadow: "-0.75rem 0 0 {colors.surface.tint}, 0.75rem 0 0 {colors.surface.tint}",
    },
  }),
  date: css({ color: "text.muted", fontSize: "sm", paddingTop: "0.5" }),
  body: css({ "& > * + *": { marginTop: "1.5" } }),
  itemTitle: css({
    color: "heading",
    fontFamily: "serif",
    fontSize: "xl",
    fontWeight: "600",
    lineHeight: "1.3",
  }),
  itemTitleLink: css({
    color: "inherit",
    textDecoration: "none",
    _visited: { color: "inherit" },
    _hover: { color: "link.hover", textDecoration: "underline" },
  }),
  summary: css({ color: "text" }),
  more: css({ fontSize: "sm", fontWeight: "600" }),
};

function Item({ item }: { item: NewsItem }) {
  const href = newsHref(item);
  const label = item.html ? "Read more" : item.link?.label;
  const title = inlineMarkdown(item.title);
  return (
    <li id={item.id} className={styles.item}>
      <time className={styles.date} dateTime={item.date}>
        {formatDate(item.date)}
      </time>
      <div className={styles.body}>
        <h3 className={styles.itemTitle}>
          {item.html ? (
            <a
              className={styles.itemTitleLink}
              href={href}
              dangerouslySetInnerHTML={{ __html: title }}
            />
          ) : (
            <span dangerouslySetInnerHTML={{ __html: title }} />
          )}
        </h3>
        {item.summary && (
          <p
            className={styles.summary}
            dangerouslySetInnerHTML={{ __html: inlineMarkdown(item.summary) }}
          />
        )}
        {href && label && (
          <p className={styles.more}>
            <a href={href} dangerouslySetInnerHTML={{ __html: `${inlineMarkdown(label)} →` }} />
          </p>
        )}
      </div>
    </li>
  );
}

export default function NewsPage() {
  const byYear = new Map<string, NewsItem[]>();
  for (const item of listNews()) {
    const year = item.date.slice(0, 4);
    byYear.set(year, [...(byYear.get(year) ?? []), item]);
  }

  return (
    <div className={cx(container(), styles.page)}>
      <header className={styles.header}>
        <p className={styles.eyebrow}>News</p>
        <h1 className={styles.title}>Latest and Archived News</h1>
      </header>
      {[...byYear].map(([year, items]) => (
        <section
          key={year}
          id={`year-${year}`}
          className={styles.year}
          aria-labelledby={`year-${year}-heading`}
        >
          <h2 id={`year-${year}-heading`}>{year}</h2>
          {/* Each item keeps its id from the old site, so /news#2024-10-02 still works. */}
          <ul className={styles.list}>
            {items.map((item) => (
              <Item key={item.id} item={item} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
