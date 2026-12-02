import { css } from "@ispn/ui/css";
import type { Citation } from "@/lib/literature";
import { inlineMarkdown } from "@/lib/society";

const styles = {
  authors: css({ fontWeight: "600", fontVariantCaps: "small-caps", letterSpacing: "0.02em" }),
  volume: css({ fontWeight: "700" }),
};

/** Inline Markdown as a span. */
function Md({ children, as: Tag = "span" }: { children: string; as?: "span" | "cite" }) {
  return <Tag dangerouslySetInnerHTML={{ __html: inlineMarkdown(children) }} />;
}

/** Ends a part of the citation with a period, unless it already ends a sentence. */
function stop(text: string): string {
  return /[.?!]["”’)]?$/.test(text.trim()) ? "" : ".";
}

function pagesWord(pages: string): string {
  return /[–-]/.test(pages) ? "Pages" : "Page";
}

/**
 * One citation, in the style of the old literature list:
 *
 *   AUTHORS (year). Title. Journal 12(3): 45–67.
 *   AUTHORS (year). Title. Pages 45–67 in Editors (eds.) Book Title. Publisher.
 *   AUTHORS (year). Book Title. Publisher. 226 pp.
 */
export function CitationEntry({ citation: c }: { citation: Citation }) {
  const isBook = !c.journal && !c.book;
  const plural = c.book?.editors && /\sand\s|&/.test(c.book.editors);
  return (
    <>
      <span className={styles.authors}>
        <Md>{c.authors}</Md>
      </span>{" "}
      ({c.year}). {isBook ? <Md as="cite">{c.title}</Md> : <Md>{c.title}</Md>}
      {stop(c.title)}{" "}
      {c.journal && (
        <>
          <Md as="cite">{c.journal}</Md>
          {c.volume && (
            <>
              {" "}
              <span className={styles.volume}>{c.volume}</span>
            </>
          )}
          {c.issue && (
            <>
              {c.volume ? "" : " "}({c.issue})
            </>
          )}
          {c.pages && <>: {c.pages}</>}.{" "}
        </>
      )}
      {c.book && (
        <>
          {c.pages && (
            <>
              {pagesWord(c.pages)} {c.pages} in{" "}
            </>
          )}
          {c.book.editors && (
            <>
              <Md>{c.book.editors}</Md> ({plural ? "eds." : "ed."}){" "}
            </>
          )}
          <Md as="cite">{c.book.title}</Md>
          {stop(c.book.title)}{" "}
          {c.book.publisher && (
            <>
              <Md>{c.book.publisher}</Md>
              {stop(c.book.publisher)}{" "}
            </>
          )}
          {c.book.url && (
            <>
              <a href={c.book.url}>{c.book.url}</a>{" "}
            </>
          )}
        </>
      )}
      {isBook && c.publisher && (
        <>
          <Md>{c.publisher}</Md>
          {stop(c.publisher)}{" "}
        </>
      )}
      {isBook && c.pageCount && (
        <>
          {c.pageCount} <abbr title="pages">pp</abbr>.{" "}
        </>
      )}
      {c.note && (
        <>
          <Md>{c.note}</Md>{" "}
        </>
      )}
      {c.doi ? (
        <a href={`https://doi.org/${c.doi}`}>doi:{c.doi}</a>
      ) : (
        c.url && <a href={c.url}>{c.url}</a>
      )}
    </>
  );
}
