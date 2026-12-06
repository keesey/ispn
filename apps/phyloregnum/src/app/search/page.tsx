import { css, cx } from "@ispn/ui/css";
import { container } from "@ispn/ui/recipes";
import type { Metadata } from "next";
import Link from "next/link";
import { Inline } from "@/components/Inline";
import { SearchForm } from "@/components/SearchForm";
import { UnpublishedBadge } from "@/components/UnpublishedBadge";
import { definitionTypeLabel, isUnpublished, nameString, recordPath } from "@/lib/records";
import { isSearchable, MIN_QUERY_LENGTH, search, type SearchResult } from "@/lib/search";

type Param = string | string[] | undefined;
type Props = { searchParams: Promise<{ q?: Param; term?: Param }> };

/** The query: ?q=, or ?term= as the old site's search sent it. */
const queryOf = async (searchParams: Props["searchParams"]) => {
  const { q, term } = await searchParams;
  const value = q ?? term;
  return (Array.isArray(value) ? value[0] : value)?.trim() ?? "";
};

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const query = await queryOf(searchParams);
  return {
    title: query ? `“${query}”: search` : "Search",
    // Records are indexed from their own pages and /names, not from every possible query.
    robots: { index: false, follow: true },
  };
}

const MATCHED: Record<SearchResult["matched"], string | undefined> = {
  number: "Registration number",
  name: undefined,
  authors: "Matched authors",
  definition: "Matched definition or specifiers",
  citations: "Matched citations",
};

const styles = {
  page: css({ paddingBlock: "12" }),
  title: css({ marginBottom: "6", textStyle: "title", color: "heading" }),
  summary: css({ marginTop: "6", color: "text.muted" }),
  results: css({ marginTop: "4", padding: "0", listStyle: "none" }),
  result: css({
    paddingBlock: "5",
    borderTop: "1px solid {colors.border}",
    "& > * + *": { marginTop: "1" },
  }),
  name: css({ fontFamily: "serif", fontSize: "xl", fontStyle: "italic" }),
  unpublished: css({ marginInlineStart: "3", verticalAlign: "0.2em" }),
  nameString: css({ color: "text.muted" }),
  definition: css({ maxWidth: "measure", fontFamily: "serif" }),
  meta: css({ color: "text.muted", fontSize: "sm" }),
};

/** The first sentence or so of a definition. */
function excerpt(text: string, length = 220): string {
  return text.length <= length ? text : `${text.slice(0, length).replace(/\s+\S*$/, "")} …`;
}

export default async function SearchPage({ searchParams }: Props) {
  const query = await queryOf(searchParams);
  const searchable = isSearchable(query);
  const results = searchable ? await search(query) : [];

  return (
    <div className={cx(container(), styles.page)}>
      <h1 className={styles.title}>Search</h1>
      <SearchForm query={query} />
      {query && !searchable && (
        <p className={styles.summary} role="status">
          Enter at least {MIN_QUERY_LENGTH} characters to search.
        </p>
      )}
      {searchable && (
        <p className={styles.summary} role="status">
          {results.length === 0
            ? `No registered names match “${query}”.`
            : `${results.length} ${results.length === 1 ? "name matches" : "names match"} “${query}”.`}{" "}
          {results.length === 0 && (
            <>
              Browse <Link href="/names">all registered names</Link>.
            </>
          )}
        </p>
      )}
      {results.length > 0 && (
        <ol className={styles.results}>
          {results.map(({ record, matched }) => (
            <li key={record.number} className={styles.result}>
              <Link href={recordPath(record)} className={styles.name}>
                {record.name}
              </Link>
              {isUnpublished(record) && <UnpublishedBadge className={styles.unpublished} />}
              <p className={styles.nameString}>
                <Inline text={nameString(record)} />
              </p>
              {record.registration.definition.text && (
                <p className={styles.definition}>
                  <Inline text={excerpt(record.registration.definition.text)} />
                </p>
              )}
              <p className={styles.meta}>
                {[`No. ${record.number}`, definitionTypeLabel(record), MATCHED[matched]]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
