import { css, cx } from "@ispn/ui/css";
import { container } from "@ispn/ui/recipes";
import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd } from "@/components/JsonLd";
import { SearchForm } from "@/components/SearchForm";
import { pageMetadata } from "@/lib/pageMetadata";
import { breadcrumbs } from "@/lib/structuredData";
import { listRecords, recordsByInitial } from "@/lib/records";

/** Rebuilt in the background at most hourly, so changes in the database appear. */
export const revalidate = 3600;

export const metadata: Metadata = pageMetadata({
  title: "Registered names",
  description:
    "Every clade name registered in RegNum, the registration database of the PhyloCode, by initial letter.",
  path: "/names",
});

const srOnly = css({ srOnly: true });

const styles = {
  page: css({ paddingBlock: "12" }),
  title: css({ textStyle: "title", color: "heading" }),
  lede: css({ marginTop: "3", maxWidth: "measure", color: "text.muted" }),
  search: css({ marginTop: "6" }),
  letters: css({
    display: "grid",
    gridTemplateColumns: "repeat(auto-fill, minmax(7rem, 1fr))",
    gap: "3",
    marginTop: "10",
    padding: "0",
    listStyle: "none",
  }),
  letter: css({
    display: "flex",
    alignItems: "baseline",
    justifyContent: "space-between",
    gap: "2",
    paddingInline: "4",
    paddingBlock: "3",
    border: "1px solid {colors.border}",
    borderRadius: "card",
    textDecoration: "none",
    _hover: { borderColor: "brand", background: "surface.raised" },
  }),
  // Not a link: muted, in a dashed box, but still readable (text.muted is 6.6:1).
  empty: css({ color: "text.muted", borderStyle: "dashed", _hover: { borderColor: "border" } }),
  initial: css({ fontFamily: "serif", fontSize: "2xl", fontWeight: "600" }),
  count: css({ color: "text.muted", fontSize: "sm" }),
};

/** The index of names: a page per initial letter, so it scales as RegNum grows. */
export default async function NamesPage() {
  const total = (await listRecords()).length;
  return (
    <div className={cx(container(), styles.page)}>
      <JsonLd data={breadcrumbs([{ name: "Names" }])} />
      <h1 className={styles.title}>Registered names</h1>
      <p className={styles.lede}>
        {total.toLocaleString("en")} clade names registered under the <cite>PhyloCode</cite>. Search
        for a name, or browse them by initial letter.
      </p>
      <SearchForm className={styles.search} />
      <ul className={styles.letters} aria-label="Names by initial letter">
        {(await recordsByInitial()).map(({ letter, records }) => (
          <li key={letter}>
            {records.length ? (
              <Link href={`/names/${letter}`} className={styles.letter}>
                <span className={styles.initial}>{letter}</span>
                <span className={styles.count}>
                  <span className={srOnly}>: </span>
                  {records.length.toLocaleString("en")}
                  <span className={srOnly}>{records.length === 1 ? " name" : " names"}</span>
                </span>
              </Link>
            ) : (
              <span className={cx(styles.letter, styles.empty)}>
                <span className={styles.initial}>{letter}</span>
                <span className={styles.count}>
                  <span className={srOnly}>: </span>0<span className={srOnly}> names</span>
                </span>
              </span>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
