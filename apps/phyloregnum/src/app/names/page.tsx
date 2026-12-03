import { css, cx } from "@ispn/ui/css";
import { container } from "@ispn/ui/recipes";
import type { Metadata } from "next";
import Link from "next/link";
import { SearchForm } from "@/components/SearchForm";
import { listRecords, recordPath, type RegNumRecord } from "@/lib/records";

export const metadata: Metadata = {
  title: "Registered names",
  description:
    "Every clade name registered in RegNum, the registration database of the PhyloCode, from A to Z.",
  alternates: { canonical: "/names" },
};

const styles = {
  page: css({ paddingBlock: "12" }),
  title: css({ textStyle: "title", color: "heading" }),
  lede: css({ marginTop: "3", maxWidth: "measure", color: "text.muted" }),
  search: css({ marginTop: "6" }),
  letters: css({
    display: "flex",
    flexWrap: "wrap",
    gap: "1",
    marginBlock: "8",
    padding: "0",
    listStyle: "none",
    "& a": {
      display: "block",
      minWidth: "8",
      paddingBlock: "1",
      borderRadius: "control",
      textAlign: "center",
      fontWeight: "600",
      textDecoration: "none",
      _hover: { background: "surface.tint" },
    },
  }),
  group: css({
    paddingTop: "6",
    borderTop: "1px solid {colors.border}",
    scrollMarginTop: "4",
    "& + &": { marginTop: "8" },
    "& h2": { color: "heading", fontFamily: "serif", fontSize: "2xl" },
  }),
  names: css({
    columns: { base: "1", sm: "2", lg: "3" },
    columnGap: "8",
    marginTop: "3",
    padding: "0",
    listStyle: "none",
    "& li": { breakInside: "avoid", paddingBlock: "1" },
    "& a": { fontStyle: "italic" },
  }),
  number: css({ marginInlineStart: "2", color: "text.muted", fontSize: "sm" }),
};

function byInitial(records: RegNumRecord[]) {
  const groups = new Map<string, RegNumRecord[]>();
  for (const record of records) {
    const initial = record.name[0]!.toUpperCase();
    groups.set(initial, [...(groups.get(initial) ?? []), record]);
  }
  return [...groups];
}

export default function NamesPage() {
  const records = listRecords();
  const groups = byInitial(records);
  return (
    <div className={cx(container(), styles.page)}>
      <h1 className={styles.title}>Registered names</h1>
      <p className={styles.lede}>
        {records.length} clade names registered under the <cite>PhyloCode</cite>, with their
        registration numbers.
      </p>
      <SearchForm className={styles.search} />
      <nav aria-label="Initial letter">
        <ul className={styles.letters}>
          {groups.map(([initial]) => (
            <li key={initial}>
              <a href={`#${initial}`}>{initial}</a>
            </li>
          ))}
        </ul>
      </nav>
      {groups.map(([initial, group]) => (
        <section key={initial} id={initial} className={styles.group}>
          <h2>{initial}</h2>
          <ul className={styles.names}>
            {group.map((record) => (
              <li key={record.number}>
                <Link href={recordPath(record)}>{record.name}</Link>
                <span className={styles.number}>{record.number}</span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
