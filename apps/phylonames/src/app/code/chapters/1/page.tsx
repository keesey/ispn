import { css, cx } from "@ispn/ui/css";
import { container } from "@ispn/ui/recipes";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { codeHref, entryName, findEntry, pageIds } from "@/lib/code";

/**
 * Chapter I used to be one page holding Articles 1 to 3, so it is cited by addresses such as
 * /code/chapters/1#note-2.1.1. Each article now has its own page. A server redirect cannot
 * see the fragment, so this page sends the reader on from the browser: to the article that
 * holds the fragment's id, or to Article 1 when there is none.
 */
export const metadata: Metadata = {
  title: "Chapter I. Taxa · PhyloCode",
  robots: { index: false },
};

const styles = {
  page: css({ paddingBlock: "12", "& > * + *": { marginTop: "4" } }),
  title: css({ textStyle: "title", color: "heading" }),
};

export default function ChapterOnePage() {
  const chapter = findEntry("chapters/1");
  const articles = chapter?.children ?? [];
  if (articles.length === 0) notFound();

  // { "note-2.1.1": "/code/articles/2/", "article-2": "/code/articles/2/", ... }
  const targets: Record<string, string> = {};
  for (const article of articles) {
    const href = codeHref(article.path);
    targets[`article-${article.path.split("/").pop()}`] = href;
    for (const id of pageIds(article.path)) targets[id] = href;
  }
  const first = codeHref(articles[0]!.path);
  const script = `(function(){var t=${JSON.stringify(targets)},id=decodeURIComponent(location.hash.slice(1)),h=t[id];location.replace(h?(id.indexOf("article-")===0&&!/\\./.test(id)?h:h+location.hash):${JSON.stringify(first)});})();`;

  return (
    <div className={cx(container(), styles.page)}>
      <script dangerouslySetInnerHTML={{ __html: script }} />
      <h1 className={styles.title}>{chapter ? entryName(chapter) : null}</h1>
      <p>Each article of Chapter I now has its own page:</p>
      <ul>
        {articles.map((article) => (
          <li key={article.path}>
            <a href={codeHref(article.path)}>{entryName(article)}</a>
          </li>
        ))}
      </ul>
    </div>
  );
}
