import { css, cx } from "@ispn/ui/css";
import { container } from "@ispn/ui/recipes";
import type { Metadata } from "next";
import Link from "next/link";
import { Inline } from "@/components/Inline";
import { SearchForm } from "@/components/SearchForm";
import { UnpublishedBadge } from "@/components/UnpublishedBadge";
import {
  abbreviatedDefinition,
  definitionTypeLabel,
  isUnpublished,
  nameString,
  recordPath,
} from "@/lib/records";
import {
  isSearchable,
  matchRanges,
  MIN_QUERY_LENGTH,
  search,
  type SearchResult,
} from "@/lib/search";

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
  match: css({
    color: "inherit",
    backgroundColor: "highlight",
    borderRadius: "2px",
    boxShadow: "0 0 4px {colors.highlight}, 0 0 8px {colors.highlight}",
    boxDecorationBreak: "clone",
  }),
  unpublished: css({ marginInlineStart: "3", verticalAlign: "0.2em" }),
  nameString: css({ color: "text.muted" }),
  definition: css({ fontFamily: "serif" }),
  meta: css({ color: "text.muted", fontSize: "sm" }),
};

/** The name, with the parts the query matched marked. */
function Highlighted({ name, query }: { name: string; query: string }) {
  const parts: React.ReactNode[] = [];
  let at = 0;
  for (const [start, end] of matchRanges(name, query)) {
    parts.push(name.slice(at, start));
    parts.push(
      <mark key={start} className={styles.match}>
        {name.slice(start, end)}
      </mark>,
    );
    at = end;
  }
  parts.push(name.slice(at));
  return <>{parts}</>;
}

export default async function SearchPage({ searchParams }: Props) {
  const query = await queryOf(searchParams);
  const searchable = isSearchable(query);
  const results = searchable ? await search(query) : [];
  const abbreviations = await Promise.all(
    results.map(({ record }) => abbreviatedDefinition(record)),
  );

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
            ? `No results found for “${query}”.`
            : `${results.length} ${results.length === 1 ? "result" : "results"} found for “${query}”.`}{" "}
          {results.length === 0 && (
            <>
              Browse <Link href="/names">all registered names</Link>.
            </>
          )}
        </p>
      )}
      {results.length > 0 && (
        <ol className={styles.results}>
          {results.map(({ record, matched }, i) => (
            <li key={record.number} className={styles.result}>
              <Link href={recordPath(record)} className={styles.name}>
                <Highlighted name={record.name} query={query} />
              </Link>
              {isUnpublished(record) && <UnpublishedBadge className={styles.unpublished} />}
              <p className={styles.nameString}>
                <Inline text={nameString(record, { given: false })} />
              </p>
              {abbreviations[i] && (
                <p className={styles.definition}>
                  <Inline text={abbreviations[i]} />
                </p>
              )}
              <p className={styles.meta}>
                {`No. ${record.number} · ${definitionTypeLabel(record)}`}
                {MATCHED[matched] && (
                  <>
                    {" · "}
                    <mark className={styles.match}>{MATCHED[matched]}</mark>
                  </>
                )}
              </p>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
