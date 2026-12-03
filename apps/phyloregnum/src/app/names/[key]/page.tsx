import { css, cx } from "@ispn/ui/css";
import { container } from "@ispn/ui/recipes";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { JsonLd } from "@/components/JsonLd";
import { LetterNav } from "@/components/LetterNav";
import { pageMetadata } from "@/lib/pageMetadata";
import { breadcrumbs } from "@/lib/structuredData";
import { findRecord, recordPath, recordsByInitial } from "@/lib/records";

/** Rebuilt in the background at most hourly, so changes in the database appear. */
export const revalidate = 3600;

/**
 * Two kinds of address share this level of /names:
 * - /names/A: the names starting with a letter.
 * - /names/4: the short, permanent link to a record, redirecting to /names/4/Acrodonta.
 */
type Props = { params: Promise<{ key: string }> };

/** Letter pages are prerendered; record numbers are redirected on request. */
export async function generateStaticParams() {
  return (await recordsByInitial())
    .filter(({ records }) => records.length)
    .map(({ letter }) => ({ key: letter }));
}

async function letterPage(params: Props["params"]) {
  const { key } = await params;
  if (/^\d+$/.test(key)) {
    const record = await findRecord(Number(key));
    if (!record) notFound();
    permanentRedirect(recordPath(record));
  }
  if (!/^[a-z]$/i.test(key)) notFound();
  if (key !== key.toUpperCase()) permanentRedirect(`/names/${key.toUpperCase()}`);
  const group = (await recordsByInitial()).find(({ letter }) => letter === key);
  if (!group?.records.length) notFound();
  return group;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { letter, records } = await letterPage(params);
  return pageMetadata({
    title: `Names starting with ${letter}`,
    description: `The ${records.length} clade names starting with ${letter} registered in RegNum, the registration database of the PhyloCode.`,
    path: `/names/${letter}`,
  });
}

const styles = {
  page: css({ paddingBlock: "12" }),
  crumbs: css({ color: "text.muted", fontSize: "sm" }),
  title: css({ marginTop: "2", textStyle: "title", color: "heading" }),
  nav: css({ marginBlock: "8" }),
  names: css({
    columns: { base: "1", sm: "2", lg: "3" },
    columnGap: "8",
    padding: "0",
    listStyle: "none",
    "& li": { breakInside: "avoid", paddingBlock: "1" },
    "& a": { fontStyle: "italic" },
  }),
  number: css({ marginInlineStart: "2", color: "text.muted", fontSize: "sm" }),
};

export default async function LetterPage({ params }: Props) {
  const { letter, records } = await letterPage(params);
  return (
    <div className={cx(container(), styles.page)}>
      <JsonLd data={breadcrumbs([{ name: "Names", path: "/names" }, { name: letter }])} />
      <p className={styles.crumbs}>
        <Link href="/names">Names</Link>
      </p>
      <h1 className={styles.title}>Names starting with {letter}</h1>
      <div className={styles.nav}>
        <LetterNav current={letter} />
      </div>
      <ul className={styles.names}>
        {records.map((record) => (
          <li key={record.number}>
            <Link href={recordPath(record)}>{record.name}</Link>
            <span className={styles.number}>{record.number}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
