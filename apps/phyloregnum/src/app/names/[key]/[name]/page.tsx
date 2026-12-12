import type { RegistrationStatus } from "@ispn/regnum-schema";
import { css, cx } from "@ispn/ui/css";
import { button, container, note } from "@ispn/ui/recipes";
import { sites } from "@ispn/ui";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { ConservationBadge } from "@/components/Conservation";
import { CopyButton } from "@/components/CopyButton";
import { Inline } from "@/components/Inline";
import { RecordSections } from "@/components/RecordSections";
import { TaxonomicRecords } from "@/components/TaxonomicRecords";
import { UnpublishedBadge } from "@/components/UnpublishedBadge";
import { JsonLd } from "@/components/JsonLd";
import { formatDate } from "@/lib/dates";
import { linkRecords } from "@/lib/taxonomic";
import { pageMetadata } from "@/lib/pageMetadata";
import { breadcrumbs, taxonName } from "@/lib/structuredData";
import {
  abbreviatedDefinition,
  findRecord,
  initialOf,
  isUnpublished,
  listRecords,
  NAME_TYPES,
  nameString,
  peopleNames,
  plainText,
  recordPath,
  type RegNumRecord,
} from "@/lib/records";

/** `key` is the registration number here (the same URL level also holds the letter pages). */
type Props = { params: Promise<{ key: string; name: string }> };

export async function generateStaticParams() {
  return (await listRecords()).map(({ number, name }) => ({ key: String(number), name }));
}

/** Rebuilt in the background at most hourly, so changes in the database appear. */
export const revalidate = 3600;

/**
 * The record for the number in the URL. The name in the URL is only for readers, so a wrong or
 * outdated one (e.g. before a spelling correction) redirects to the right address.
 */
async function resolve(params: Props["params"]): Promise<RegNumRecord> {
  const { key: number, name } = await params;
  const record = /^\d+$/.test(number) ? await findRecord(Number(number)) : undefined;
  if (!record) notFound();
  if (decodeURIComponent(name) !== record.name) permanentRedirect(recordPath(record));
  return record;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const record = await resolve(params);
  const { name, definition } = record.registration;
  const description = [
    `${record.name}: ${NAME_TYPES[name.type].toLowerCase()} registered in RegNum (no. ${record.number}).`,
    definition.text,
  ]
    .filter(Boolean)
    .join(" ");
  // The preview image comes from opengraph-image.tsx beside this page.
  return pageMetadata({
    title: record.name,
    description: plainText(description).slice(0, 300),
    path: recordPath(record),
    siteImage: false,
  });
}

const styles = {
  page: css({ paddingBlock: "12" }),
  // The name, then "Not yet published" if it applies, wrapping under it on narrow screens.
  heading: css({
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    columnGap: "4",
    rowGap: "2",
    marginTop: "2",
    fontSize: "sm",
  }),
  title: css({ textStyle: "title", color: "heading", fontStyle: "italic" }),
  nameString: css({
    marginTop: "2",
    maxWidth: "measure",
    color: "text.muted",
    fontFamily: "serif",
    fontSize: "lg",
  }),
  // The name's records in taxonomic databases, under the name string.
  records: css({ marginTop: "3" }),
  layout: css({
    display: "grid",
    gridTemplateColumns: { base: "1fr", lg: "minmax(0, 2fr) minmax(0, 1fr)" },
    gap: { base: "10", lg: "12" },
    marginTop: "10",
    alignItems: "start",
  }),
  aside: css({
    padding: "5",
    border: "1px solid {colors.border}",
    borderRadius: "card",
    fontSize: "sm",
    "& h2": { marginBottom: "3", color: "heading", fontFamily: "serif", fontSize: "lg" },
    "& dl": { display: "grid", gap: "3", margin: "0" },
    "& dt": { color: "text.muted", fontWeight: "600" },
    "& dd": { margin: "0", overflowWrap: "anywhere" },
  }),
  sidebar: css({ display: "grid", gap: "6", alignContent: "start" }),
  citation: css({ margin: "0", overflowWrap: "anywhere" }),
  copy: css({ marginTop: "3", paddingBlock: "1", fontSize: "sm" }),
  previewNote: css({ marginTop: "12", fontSize: "sm" }),
};

const STATUSES: Record<RegistrationStatus, string> = {
  draft: "Draft",
  submitted: "Submitted",
  returned: "Returned",
  registered: "Registered",
  published: "Published",
  rejected: "Rejected",
  withdrawn: "Withdrawn",
};

/**
 * The latest status and its date. For a published name, the publication's own date (Art. 5), as
 * in its citation; otherwise when the status changed: from the history, else the registration date.
 */
function latestStatus(record: RegNumRecord): { status: RegistrationStatus; date?: string } {
  const { history, status, registeredOn, publication } = record.registration;
  const last = history.at(-1);
  const latest = last
    ? { status: last.to, date: last.at.slice(0, 10) }
    : { status, date: registeredOn };
  return latest.status === "published" && publication?.date
    ? { ...latest, date: publication.date }
    : latest;
}

/** The record's permanent address, e.g. https://www.phyloregnum.org/names/4. */
function permanentLink(record: RegNumRecord): string {
  return `${sites.phyloregnum.origin}/names/${record.number}`;
}

/**
 * How to cite the record: the name with its authorship and status (Art. 20), its registration
 * number, and its permanent address. Plain text, for copying.
 */
function citationText(record: RegNumRecord): string {
  const temporary = isUnpublished(record) ? " (temporary)" : "";
  return `${plainText(nameString(record))} RegNum ${record.number}${temporary}, ${permanentLink(record)}`;
}

export default async function RecordPage({ params }: Props) {
  const record = await resolve(params);
  const { definitionalAuthors } = record.registration;
  const status = latestStatus(record);
  const abbreviation = await abbreviatedDefinition(record);
  const sameAs = (await linkRecords(record.registration.name.taxonomicRecords)).flatMap(
    (r) => r.href ?? [],
  );

  return (
    <article className={cx(container(), styles.page)}>
      <JsonLd
        data={[
          taxonName(record, sameAs),
          breadcrumbs([
            { name: "Names", path: "/names" },
            { name: initialOf(record.name), path: `/names/${initialOf(record.name)}` },
            { name: record.name },
          ]),
        ]}
      />
      <header>
        <Breadcrumbs
          items={[
            { href: "/names", label: "Names" },
            { href: `/names/${initialOf(record.name)}`, label: initialOf(record.name) },
          ]}
        />
        <div className={styles.heading}>
          <h1 className={styles.title}>{record.name}</h1>
          {isUnpublished(record) && <UnpublishedBadge />}
          {record.registration.name.conservation && (
            <ConservationBadge conservation={record.registration.name.conservation} />
          )}
        </div>
        <p className={styles.nameString}>
          <Inline text={nameString(record)} />
        </p>
        <TaxonomicRecords
          records={record.registration.name.taxonomicRecords}
          className={styles.records}
        />
      </header>

      <div className={styles.layout}>
        <div>
          <RecordSections registration={record.registration} emendations={record.emendations} />
        </div>

        <div className={styles.sidebar}>
          <aside className={styles.aside} aria-label="Registration">
            <h2>Registration</h2>
            <dl>
              <div>
                <dt>Registration number</dt>
                <dd>{record.number}</dd>
              </div>
              <div>
                {/* The latest status as the heading, with its date. */}
                <dt>{STATUSES[status.status]}</dt>
                <dd>
                  {status.date && <time dateTime={status.date}>{formatDate(status.date)}</time>}
                </dd>
              </div>
              {definitionalAuthors.length > 0 && (
                <div>
                  <dt>Authors</dt>
                  <dd>{peopleNames(definitionalAuthors)}</dd>
                </div>
              )}
              {abbreviation && (
                <div>
                  <dt>Definition (abbreviated)</dt>
                  <dd>
                    <Inline text={abbreviation} />
                  </dd>
                </div>
              )}
              <div>
                <dt>UUID</dt>
                <dd>
                  <code>{record.registration.id}</code>
                </dd>
              </div>
              <div>
                <dt>Permanent link</dt>
                <dd>
                  <Link href={`/names/${record.number}`}>
                    phyloregnum.org/names/{record.number}
                  </Link>
                </dd>
              </div>
            </dl>
          </aside>
          <aside className={styles.aside} aria-labelledby="cite">
            <h2 id="cite">Cite this record</h2>
            <p className={styles.citation}>
              <Inline text={nameString(record)} /> RegNum {record.number}
              {isUnpublished(record) ? " (temporary)" : ""}, {permanentLink(record)}
            </p>
            <CopyButton
              text={citationText(record)}
              className={cx(button({ variant: "secondary" }), styles.copy)}
            />
          </aside>
        </div>
      </div>

      <aside className={cx(note(), styles.previewNote)}>
        <strong>Preview</strong>
        <p>
          This record was imported from the current RegNum database, which for many names lists
          fewer specifiers than the definition names and stores definitions without italics. The
          records are being reviewed and completed before RegNum moves here.
        </p>
      </aside>
    </article>
  );
}
