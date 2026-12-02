import { css, cx } from "@ispn/ui/css";
import { card, container } from "@ispn/ui/recipes";
import Link from "next/link";
import { formatDate, listNews, newsHref, type NewsItem } from "@/lib/news";
import { inlineMarkdown } from "@/lib/society";

const styles = {
  section: css({ paddingBottom: "16" }),
  heading: css({
    display: "flex",
    flexWrap: "wrap",
    alignItems: "baseline",
    justifyContent: "space-between",
    gap: "4",
    marginBottom: "6",
    "& > h2": { color: "heading", fontFamily: "serif", fontSize: "3xl", fontWeight: "600" },
  }),
  all: css({ fontSize: "sm", fontWeight: "600" }),
  list: css({
    display: "grid",
    gridTemplateColumns: { base: "1fr", lg: "repeat(3, 1fr)" },
    gap: "6",
    margin: "0",
    padding: "0",
    listStyle: "none",
  }),
  item: css({
    display: "flex",
    flexDirection: "column",
    "& > :last-child": { marginTop: "auto", paddingTop: "3" },
  }),
  date: css({ color: "text.muted", fontFamily: "sans", fontSize: "sm" }),
  more: css({ fontSize: "sm", fontWeight: "600" }),
};

function FeaturedItem({ item }: { item: NewsItem }) {
  const href = newsHref(item);
  const label = item.html ? "Read more" : item.link?.label;
  return (
    <li className={cx(card(), styles.item)}>
      <time className={styles.date} dateTime={item.date}>
        {formatDate(item.date)}
      </time>
      <h3 dangerouslySetInnerHTML={{ __html: inlineMarkdown(item.title) }} />
      {item.summary && <p dangerouslySetInnerHTML={{ __html: inlineMarkdown(item.summary) }} />}
      {href && label && (
        <p className={styles.more}>
          {/* The whole title would make a long link; the label says where it goes. */}
          <a href={href} dangerouslySetInnerHTML={{ __html: `${inlineMarkdown(label)} →` }} />
        </p>
      )}
    </li>
  );
}

/** News items marked `featured`, newest first, for the home page. */
export function FeaturedNews() {
  const featured = listNews().filter((item) => item.featured);
  if (featured.length === 0) return null;
  return (
    <section className={cx(container(), styles.section)} aria-labelledby="latest-news">
      <div className={styles.heading}>
        <h2 id="latest-news">Latest News</h2>
        <Link className={styles.all} href="/news">
          All news →
        </Link>
      </div>
      <ul className={styles.list}>
        {featured.map((item) => (
          <FeaturedItem key={item.id} item={item} />
        ))}
      </ul>
    </section>
  );
}
