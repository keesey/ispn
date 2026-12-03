import type {
  ExternalLink,
  RegistrationStatus,
  ReferencePhylogeny,
  Specifier as SpecifierData,
} from "@ispn/regnum-schema";
import { css, cx } from "@ispn/ui/css";
import { button, container, note } from "@ispn/ui/recipes";
import { sites } from "@ispn/ui";
import type { Metadata } from "next";
import { Fragment, type ReactNode } from "react";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { Citation } from "@/components/Citation";
import { CodeName } from "@/components/CodeName";
import { CopyButton } from "@/components/CopyButton";
import { Inline } from "@/components/Inline";
import { UnpublishedBadge } from "@/components/UnpublishedBadge";
import { JsonLd } from "@/components/JsonLd";
import { pageMetadata } from "@/lib/pageMetadata";
import { breadcrumbs, taxonName } from "@/lib/structuredData";
import {
  definitionTypeLabel,
  findRecord,
  findRecordById,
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
  crumbs: css({ color: "text.muted", fontSize: "sm" }),
  title: css({ marginTop: "2", textStyle: "title", color: "heading", fontStyle: "italic" }),
  nameString: css({
    marginTop: "2",
    maxWidth: "measure",
    color: "text.muted",
    fontFamily: "serif",
    fontSize: "lg",
  }),
  badges: css({ display: "flex", flexWrap: "wrap", gap: "2", marginTop: "4", fontSize: "sm" }),
  badge: css({
    paddingInline: "2.5",
    paddingBlock: "0.5",
    borderRadius: "full",
    background: "surface.tint",
    color: "brand",
    fontWeight: "600",
  }),
  layout: css({
    display: "grid",
    gridTemplateColumns: { base: "1fr", lg: "minmax(0, 2fr) minmax(0, 1fr)" },
    gap: { base: "10", lg: "12" },
    marginTop: "10",
    alignItems: "start",
  }),
  section: css({
    "& + &": { marginTop: "10" },
    "& h2": { marginBottom: "3", color: "heading", fontFamily: "serif", fontSize: "xl" },
    "& h3": {
      marginTop: "5",
      marginBottom: "2",
      color: "heading",
      fontSize: "md",
      fontWeight: "600",
    },
  }),
  definition: css({
    margin: "0",
    paddingInlineStart: "5",
    borderInlineStart: "3px solid {colors.brand}",
    fontFamily: "serif",
    fontSize: "xl",
    lineHeight: "1.5",
  }),
  // Type and specifiers, under the definition text.
  definitionFields: css({ marginTop: "6" }),
  fields: css({
    display: "grid",
    gridTemplateColumns: "max-content minmax(0, 1fr)",
    columnGap: "4",
    rowGap: "2",
    margin: "0",
    "& dt": { color: "text.muted", fontSize: "sm", fontWeight: "600", paddingTop: "0.5" },
    "& dd": { margin: "0" },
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
  list: css({ margin: "0", paddingInlineStart: "5", "& li + li": { marginTop: "3" } }),
  // In the definition's field list: flush with the other values, so no indent or bullets.
  specifiers: css({
    margin: "0",
    padding: "0",
    listStyle: "none",
    "& li + li": { marginTop: "3" },
  }),
  muted: css({ color: "text.muted", fontSize: "sm" }),
  // Subtle badges for a specifier's role and whether it is extant.
  tags: css({ display: "inline-flex", gap: "1", marginInlineStart: "2", verticalAlign: "0.1em" }),
  tag: css({
    paddingInline: "1.5",
    borderRadius: "control",
    boxShadow: "inset 0 0 0 1px {colors.border}",
    color: "text.muted",
    fontSize: "xs",
    lineHeight: "1.6",
  }),
  sidebar: css({ display: "grid", gap: "6", alignContent: "start" }),
  citation: css({ margin: "0", overflowWrap: "anywhere" }),
  copy: css({ marginTop: "3", paddingBlock: "1", fontSize: "sm" }),
  previewNote: css({ marginTop: "12", fontSize: "sm" }),
};

/** A specifier's role (Art. 11.2) and, for crown clades, whether it is extant (Art. 9.9). */
function Tags({ specifier }: { specifier: SpecifierData }) {
  const tags = [
    specifier.role,
    specifier.extant === undefined ? undefined : specifier.extant ? "extant" : "extinct",
  ].filter(Boolean);
  return (
    <span className={styles.tags}>
      {tags.map((tag) => (
        <span key={tag} className={styles.tag}>
          {tag}
        </span>
      ))}
    </span>
  );
}

const LINK_SOURCES: Record<ExternalLink["source"], string> = {
  ncbi: "NCBI",
  gbif: "GBIF",
  pbdb: "PBDB",
  otl: "Open Tree",
  treebase: "TreeBASE",
  ubio: "uBio",
  other: "Web",
};

function Links({ links }: { links: ExternalLink[] }) {
  const shown = links.filter((link) => link.source !== "other" || link.url);
  if (!shown.length) return null;
  return (
    <div className={styles.muted}>
      {shown.map((link, i) => {
        const label =
          link.source === "other" ? "Web" : `${LINK_SOURCES[link.source]} ${link.id ?? ""}`;
        return (
          <Fragment key={i}>
            {i > 0 && " · "}
            {/* uBio has shut down, so its identifiers are shown without links. */}
            {link.url && link.source !== "ubio" ? <a href={link.url}>{label}</a> : label}
          </Fragment>
        );
      })}
    </div>
  );
}

/**
 * A species name with its authority and code: "_Agama agama_ (Linnaeus 1758) (ICZN)". The
 * authority is in parentheses when the name is not in its original combination.
 */
function SpeciesName({
  name,
  authors,
  year,
  parenthetical,
  code,
}: {
  name: string;
  authors: string;
  year: string;
  parenthetical?: boolean;
  code?: string;
}) {
  const cited = [authors, year].filter(Boolean).join(" ");
  const authority = parenthetical && cited ? `(${cited})` : cited;
  return (
    <>
      <Inline text={name} />
      {authority && ` ${authority}`}
      {code && (
        <>
          {" "}
          (<CodeName code={code} />)
        </>
      )}
    </>
  );
}

function Specifier({ specifier }: { specifier: SpecifierData }) {
  let main: ReactNode;
  let detail: string | undefined;
  switch (specifier.kind) {
    case "species":
      main = <SpeciesName {...specifier} />;
      break;
    case "specimen":
      main = specifier.typifies ? (
        <>
          {specifier.typifies.typeKind ?? "Type specimen"} of{" "}
          <SpeciesName {...specifier.typifies} />
        </>
      ) : (
        <>Specimen {[specifier.repository, specifier.collectionData].filter(Boolean).join(" ")}</>
      );
      detail = specifier.description;
      break;
    case "apomorphy":
      main = (
        <>
          Apomorphy: <Inline text={specifier.name ?? specifier.description} />
        </>
      );
      if (specifier.name && specifier.description !== specifier.name)
        detail = specifier.description;
      break;
  }
  return (
    <li>
      {main}
      <Tags specifier={specifier} />
      {detail && (
        <div className={styles.muted}>
          <Inline text={detail} />
        </div>
      )}
      <Links links={specifier.links} />
    </li>
  );
}

/** A total clade's specifier: the crown clade, itself a registered name (Arts. 9.10, 10.4). */
async function CrownClade({ id, number }: { id: string; number?: number }) {
  const crown = (await findRecordById(id)) ?? (number ? await findRecord(number) : undefined);
  return (
    <li>
      Crown clade{" "}
      <em>{crown ? <Link href={recordPath(crown)}>{crown.name}</Link> : `no. ${number ?? "?"}`}</em>
    </li>
  );
}

const STATUSES: Record<RegistrationStatus, string> = {
  draft: "Draft",
  submitted: "Submitted",
  returned: "Returned",
  registered: "Registered",
  published: "Published",
  rejected: "Rejected",
  withdrawn: "Withdrawn",
};

/** The latest status and when it changed: from the history, else the registration date. */
function latestStatus(record: RegNumRecord): { status: RegistrationStatus; date?: string } {
  const { history, status, registeredOn } = record.registration;
  const last = history.at(-1);
  return last ? { status: last.to, date: last.at.slice(0, 10) } : { status, date: registeredOn };
}

/** "7 June 2020"; "June 2020" or "2020" for a partial date. */
function formatDate(date: string): string {
  const [year, month, day] = date.split("-").map(Number);
  if (!month) return String(year);
  return new Intl.DateTimeFormat("en-GB", {
    ...(day ? { day: "numeric" } : {}),
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year!, month - 1, day ?? 1)));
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

/** "Fig. 1 _in_ M. D. Ezcurra, … (2014). …": the figure or tree first, then where it is. */
function Phylogeny({ phylogeny }: { phylogeny: ReferencePhylogeny }) {
  const { figure, publication, url } = phylogeny;
  // References imported as text from the old pages already name the figure.
  const shownFigure = figure && !publication?.title.includes(figure) ? figure : undefined;
  return (
    <li>
      {shownFigure && (
        <>
          {/^fig/i.test(shownFigure) ? shownFigure : `Fig. ${shownFigure}`}
          {(publication || url) && (
            <>
              {" "}
              <em>in</em>{" "}
            </>
          )}
        </>
      )}
      {publication && <Citation publication={publication} />}
      {!publication && url && <a href={url}>{url}</a>}
    </li>
  );
}

export default async function RecordPage({ params }: Props) {
  const record = await resolve(params);
  const { name, definition, publication, definitionalAuthors, authorComments } =
    record.registration;
  const status = latestStatus(record);
  const { specifiers, crownClade, referencePhylogenies: phylogenies } = definition;
  const preexisting = name.type === "converted" ? name.preexisting : undefined;
  const definitionType = definitionTypeLabel(record);

  return (
    <article className={cx(container(), styles.page)}>
      <JsonLd
        data={[
          taxonName(record),
          breadcrumbs([
            { name: "Names", path: "/names" },
            { name: initialOf(record.name), path: `/names/${initialOf(record.name)}` },
            { name: record.name },
          ]),
        ]}
      />
      <header>
        <p className={styles.crumbs}>
          <Link href="/names">Names</Link> ›{" "}
          <Link href={`/names/${initialOf(record.name)}`}>{initialOf(record.name)}</Link>
        </p>
        <h1 className={styles.title}>{record.name}</h1>
        <p className={styles.nameString}>
          <Inline text={nameString(record)} />
        </p>
        <p className={styles.badges}>
          {isUnpublished(record) && <UnpublishedBadge />}
          <span className={styles.badge}>{NAME_TYPES[name.type]}</span>
          <span className={styles.badge}>{definitionType}</span>
        </p>
      </header>

      <div className={styles.layout}>
        <div>
          <section className={styles.section} aria-labelledby="definition">
            <h2 id="definition">Definition</h2>
            {definition.text && (
              <blockquote className={styles.definition}>
                <Inline text={definition.text} />
              </blockquote>
            )}
            {definition.qualifyingClause && (
              <>
                <h3>Qualifying clause</h3>
                <p>
                  <Inline text={definition.qualifyingClause} />
                </p>
              </>
            )}
            <dl className={cx(styles.fields, styles.definitionFields)}>
              <dt>Type</dt>
              <dd>{definitionType}</dd>
              {(crownClade || specifiers.length > 0) && (
                <>
                  <dt>Specifiers</dt>
                  <dd>
                    <ul className={styles.specifiers}>
                      {crownClade && <CrownClade {...crownClade} />}
                      {specifiers.map((specifier, i) => (
                        <Specifier key={i} specifier={specifier} />
                      ))}
                    </ul>
                  </dd>
                </>
              )}
            </dl>
          </section>

          {publication && (
            <section className={styles.section} aria-labelledby="protologue">
              <h2 id="protologue">
                {isUnpublished(record) ? "To be published in" : "Published in"}
              </h2>
              <p>
                <Citation publication={publication} />
              </p>
              {isUnpublished(record) && (
                <p className={styles.muted}>
                  This name is registered but its publication has not been confirmed, so its
                  registration number is temporary. It is not established until the work is
                  published (Arts. 7.2, 8.1).
                </p>
              )}
            </section>
          )}

          {preexisting && (
            <section className={styles.section} aria-labelledby="preexisting">
              <h2 id="preexisting">Preexisting name</h2>
              <dl className={styles.fields}>
                {preexisting.authors.length > 0 && (
                  <>
                    <dt>Author</dt>
                    <dd>{peopleNames(preexisting.authors)}</dd>
                  </>
                )}
                {preexisting.code && (
                  <>
                    <dt>Code</dt>
                    <dd>
                      {preexisting.code === "none" ? (
                        "None"
                      ) : (
                        <CodeName code={preexisting.code} full />
                      )}
                    </dd>
                  </>
                )}
                {(preexisting.publication.title || preexisting.publication.authors.length > 0) && (
                  <>
                    <dt>Published in</dt>
                    <dd>
                      <Citation publication={preexisting.publication} />
                    </dd>
                  </>
                )}
              </dl>
            </section>
          )}

          {phylogenies.length > 0 && (
            <section className={styles.section} aria-labelledby="phylogenies">
              <h2 id="phylogenies">Reference phylogenies</h2>
              <ol className={styles.list}>
                {phylogenies.map((phylogeny, i) => (
                  <Phylogeny key={i} phylogeny={phylogeny} />
                ))}
              </ol>
            </section>
          )}

          {definition.apomorphyStatement && (
            // Instead of, or as well as, a reference phylogeny (Art. 9.13).
            <section className={styles.section} aria-labelledby="apomorphies">
              <h2 id="apomorphies">Diagnostic apomorphies</h2>
              <p>
                <Inline text={definition.apomorphyStatement} />
              </p>
            </section>
          )}

          {authorComments && (
            <section className={styles.section} aria-labelledby="comments">
              <h2 id="comments">Comments</h2>
              <p>
                <Inline text={authorComments} />
              </p>
            </section>
          )}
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
