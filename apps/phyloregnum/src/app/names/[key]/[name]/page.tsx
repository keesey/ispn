import type { SnapshotPhylogeny, SnapshotSpecifier } from "@ispn/regnum-schema";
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
  findRecord,
  initialOf,
  isUnpublished,
  listRecords,
  peopleNames,
  plainText,
  recordPath,
  type RegNumRecord,
} from "@/lib/records";

/** `key` is the registration number here (the same URL level also holds the letter pages). */
type Props = { params: Promise<{ key: string; name: string }> };

export function generateStaticParams() {
  return listRecords().map(({ number, name }) => ({ key: String(number), name }));
}

/**
 * The record for the number in the URL. The name in the URL is only for readers, so a wrong or
 * outdated one (e.g. before a spelling correction) redirects to the right address.
 */
async function resolve(params: Props["params"]): Promise<RegNumRecord> {
  const { key: number, name } = await params;
  const record = /^\d+$/.test(number) ? findRecord(Number(number)) : undefined;
  if (!record) notFound();
  if (decodeURIComponent(name) !== record.name) permanentRedirect(recordPath(record));
  return record;
}

const STATUS = { new: "New clade name", converted: "Converted clade name" } as const;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const record = await resolve(params);
  const description = [
    `${record.name}: ${record.status ? STATUS[record.status].toLowerCase() : "clade name"} registered in RegNum (no. ${record.number}).`,
    record.definition,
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

function Specifier({ specifier }: { specifier: SnapshotSpecifier }) {
  // Species authorities give family names only: "Linnaeus 1758".
  const authors = (specifier.authors ?? []).map((person) => person.family);
  const authorNames =
    authors.length > 1 ? `${authors.slice(0, -1).join(", ")} & ${authors.at(-1)}` : authors[0];
  const authority = [authorNames, specifier.year].filter(Boolean).join(" ");
  const species = specifier.name && (
    <>
      <Inline text={specifier.name} />
      {authority && ` ${authority}`}
      {specifier.code && (
        <>
          {" "}
          (<CodeName code={specifier.code} />)
        </>
      )}
    </>
  );
  const links = (specifier.links ?? []).filter((l) => l.source !== "Web" || l.url);

  let main: ReactNode;
  if (specifier.crown) {
    // A total clade's specifier is a crown clade, itself a registered name.
    const crown = specifier.crown.number ? findRecord(specifier.crown.number) : undefined;
    main = (
      <>
        Crown clade{" "}
        <em>{crown ? <Link href={recordPath(crown)}>{crown.name}</Link> : specifier.crown.name}</em>
      </>
    );
  } else if (specifier.characterName) {
    main = (
      <>
        Apomorphy: <Inline text={specifier.characterName} />
        {species && <> (in {species})</>}
      </>
    );
  } else {
    main = species ?? <Inline text={specifier.type} />;
  }

  return (
    <li>
      {main}
      {specifier.kind && (
        // "internal extant" → two badges: role (Art. 11.2) and whether extant (Art. 9.9).
        <span className={styles.tags}>
          {specifier.kind.split(/\s+/).map((tag) => (
            <span key={tag} className={styles.tag}>
              {tag}
            </span>
          ))}
        </span>
      )}
      {specifier.characterDescription && (
        <div className={styles.muted}>
          <Inline text={specifier.characterDescription} />
        </div>
      )}
      {links.length > 0 && (
        <div className={styles.muted}>
          {links.map((link, i) => (
            <Fragment key={i}>
              {i > 0 && " · "}
              {/* uBio has shut down, so its identifiers are shown without links. */}
              {link.url && link.source !== "uBio" ? (
                <a href={link.url}>
                  {link.source === "Web" ? "Web" : `${link.source} ${link.id ?? ""}`}
                </a>
              ) : (
                `${link.source} ${link.id ?? ""}`
              )}
            </Fragment>
          ))}
        </div>
      )}
    </li>
  );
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
  return `${plainText(record.nameString)} RegNum ${record.number}${temporary}, ${permanentLink(record)}`;
}

function Phylogeny({ phylogeny }: { phylogeny: SnapshotPhylogeny }) {
  return (
    <li>
      <Inline text={phylogeny.citation} />
    </li>
  );
}

export default async function RecordPage({ params }: Props) {
  const record = await resolve(params);
  const specifiers = record.specifiers ?? [];
  const phylogenies = [record.primaryPhylogeny, ...(record.additionalPhylogenies ?? [])].filter(
    (p): p is SnapshotPhylogeny => !!p,
  );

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
          <Inline text={record.nameString} />
        </p>
        <p className={styles.badges}>
          {isUnpublished(record) && <UnpublishedBadge />}
          {record.status && <span className={styles.badge}>{STATUS[record.status]}</span>}
          {record.definitionType && <span className={styles.badge}>{record.definitionType}</span>}
        </p>
      </header>

      <div className={styles.layout}>
        <div>
          {(record.definition || record.definitionType || specifiers.length > 0) && (
            <section className={styles.section} aria-labelledby="definition">
              <h2 id="definition">Definition</h2>
              {record.definition && (
                <blockquote className={styles.definition}>
                  <Inline text={record.definition} />
                </blockquote>
              )}
              {record.qualifyingClause && (
                <>
                  <h3>Qualifying clause</h3>
                  <p>
                    <Inline text={record.qualifyingClause} />
                  </p>
                </>
              )}
              <dl className={cx(styles.fields, styles.definitionFields)}>
                {record.definitionType && (
                  <>
                    <dt>Type</dt>
                    <dd>{record.definitionType}</dd>
                  </>
                )}
                {specifiers.length > 0 && (
                  <>
                    <dt>Specifiers</dt>
                    <dd>
                      <ul className={styles.specifiers}>
                        {specifiers.map((specifier, i) => (
                          <Specifier key={i} specifier={specifier} />
                        ))}
                      </ul>
                    </dd>
                  </>
                )}
              </dl>
            </section>
          )}

          {record.citation && (
            <section className={styles.section} aria-labelledby="protologue">
              <h2 id="protologue">
                {isUnpublished(record) ? "To be published in" : "Published in"}
              </h2>
              <p>
                <Citation citation={record.citation} />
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

          {record.preexisting && (
            <section className={styles.section} aria-labelledby="preexisting">
              <h2 id="preexisting">Preexisting name</h2>
              <dl className={styles.fields}>
                {record.preexisting.authors?.length ? (
                  <>
                    <dt>Author</dt>
                    <dd>{peopleNames(record.preexisting.authors)}</dd>
                  </>
                ) : null}
                {record.preexisting.code && (
                  <>
                    <dt>Code</dt>
                    <dd>
                      <CodeName code={record.preexisting.code} />
                    </dd>
                  </>
                )}
                {record.preexisting.citation && (
                  <>
                    <dt>Published in</dt>
                    <dd>
                      <Citation citation={record.preexisting.citation} />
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

          {record.comments && (
            <section className={styles.section} aria-labelledby="comments">
              <h2 id="comments">Comments</h2>
              <p>
                <Inline text={record.comments} />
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
              {record.authors?.length ? (
                <div>
                  <dt>Authors</dt>
                  <dd>{peopleNames(record.authors)}</dd>
                </div>
              ) : null}
              {record.uuid && (
                <div>
                  <dt>UUID</dt>
                  <dd>
                    <code>{record.uuid}</code>
                  </dd>
                </div>
              )}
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
              <Inline text={record.nameString} /> RegNum {record.number}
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
          This page is built from the public records of the current RegNum site. For many names that
          site lists fewer specifiers than the definition names, and it shows definitions without
          italics. Full records will appear when the registration database moves here.
        </p>
      </aside>
    </article>
  );
}
