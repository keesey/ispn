import { css, cx } from "@ispn/ui/css";
import { container, prose } from "@ispn/ui/recipes";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { JsonLd } from "@/components/JsonLd";
import { formatDate, listNews, readNewsItem } from "@/lib/news";
import { inlineMarkdown } from "@/lib/society";
import { absolute, breadcrumbs, ORGANIZATION_ID, plainText } from "@/lib/structuredData";
import type { NewsArticle } from "schema-dts";
import { pageMetadata } from "@/lib/pageMetadata";

type Props = { params: Promise<{ id: string }> };

export const dynamicParams = false;

/** Only items with a body have a page of their own. */
export function generateStaticParams() {
  return listNews()
    .filter((item) => item.html)
    .map(({ id }) => ({ id }));
}

function article(id: string) {
  const item = readNewsItem(id);
  return item.html ? item : undefined;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const item = article((await params).id);
  if (!item) return {};
  // Titles and summaries are inline Markdown; metadata wants plain text.
  return pageMetadata({
    title: plainText(item.title),
    description: item.summary && plainText(item.summary),
    path: `/news/${item.id}`,
    type: "article",
    publishedTime: item.date,
  });
}

const styles = {
  page: css({ paddingBlock: "12" }),
  crumbs: css({ color: "text.muted", fontSize: "sm" }),
  title: css({ marginTop: "2", maxWidth: "measure", textStyle: "title", color: "heading" }),
  date: css({ display: "block", marginTop: "3", color: "text.muted" }),
  body: css({
    marginTop: "8",
    "& small": { display: "block", color: "text.muted", fontSize: "sm" },
    "& [id^='footnote']": { color: "text.muted", fontSize: "sm", scrollMarginTop: "6" },
  }),
  back: css({ marginTop: "12", fontSize: "sm", fontWeight: "600" }),
};

export default async function NewsArticlePage({ params }: Props) {
  const item = article((await params).id);
  if (!item) notFound();
  const headline = plainText(item.title);
  const structuredData = [
    {
      "@type": "NewsArticle",
      headline,
      datePublished: item.date,
      ...(item.summary ? { description: plainText(item.summary) } : {}),
      url: absolute(`/news/${item.id}`),
      mainEntityOfPage: absolute(`/news/${item.id}`),
      publisher: { "@id": ORGANIZATION_ID },
      author: { "@id": ORGANIZATION_ID },
      inLanguage: "en",
    } satisfies NewsArticle,
    breadcrumbs([{ name: "News", path: "/news" }, { name: headline }]),
  ];

  return (
    <article className={cx(container(), styles.page)}>
      <JsonLd data={structuredData} />
      <header>
        <p className={styles.crumbs}>
          <Link href="/news">News</Link>
        </p>
        <h1
          className={styles.title}
          dangerouslySetInnerHTML={{ __html: inlineMarkdown(item.title) }}
        />
        <time className={styles.date} dateTime={item.date}>
          {formatDate(item.date)}
        </time>
      </header>
      <div className={cx(prose(), styles.body)} dangerouslySetInnerHTML={{ __html: item.html! }} />
      <p className={styles.back}>
        <Link href={`/news#${item.id}`}>← All news</Link>
      </p>
    </article>
  );
}
