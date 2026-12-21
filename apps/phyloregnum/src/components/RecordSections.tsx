import type { EmendationRegistration, Registration } from "@ispn/regnum-schema";
import { css, cx } from "@ispn/ui/css";
import { Citation } from "@/components/Citation";
import { CodeName } from "@/components/CodeName";
import { ConservationFields } from "@/components/Conservation";
import { Emendations } from "@/components/Emendations";
import { Inline } from "@/components/Inline";
import { Provisions } from "@/components/Provisions";
import { Phylogeny } from "@/components/ReferencePhylogeny";
import { ReplacedName } from "@/components/ReplacedName";
import { CrownClade, Specifier, specifierList } from "@/components/Specifiers";
import { TaxonomicRecords } from "@/components/TaxonomicRecords";
import { definitionTypeName, peopleNames } from "@/lib/records";

/** A section of a record, for other sections beside these (e.g. the review page's Validator). */
export const recordSection = css({
  "& + &": { marginTop: "10" },
  "& h2": { marginBottom: "3", color: "heading", fontFamily: "serif", fontSize: "xl" },
  "& h3": {
    marginTop: "5",
    marginBottom: "2",
    color: "heading",
    fontSize: "md",
    fontWeight: "600",
  },
});

// Quoted from the protologue: the definition, and the authors' comments.
const quote = {
  margin: "0",
  paddingInlineStart: "5",
  borderInlineStart: "3px solid {colors.brand}",
  fontFamily: "serif",
  lineHeight: "1.5",
  "& p": { margin: "0" },
} as const;

const styles = {
  definition: css(quote, { fontSize: "xl" }),
  clause: css({ marginTop: "4" }),
  // Like the field labels below, so it reads as a label, not as part of the quoted text.
  clauseLabel: css({
    marginBottom: "1",
    color: "text.muted",
    fontFamily: "sans",
    fontSize: "sm",
    fontWeight: "600",
  }),
  // Type and specifiers, under the definition text.
  definitionFields: css({ marginTop: "6" }),
  // A fixed label column, so the fields line up from one section to the next.
  fields: css({
    display: "grid",
    gridTemplateColumns: { base: "1fr", sm: "8rem minmax(0, 1fr)" },
    columnGap: "4",
    rowGap: "2",
    margin: "0",
    "& dt": { color: "text.muted", fontSize: "sm", fontWeight: "600", paddingTop: "0.5" },
    "& dd": { margin: "0" },
  }),
  // Smaller than the definition, as comments run to several paragraphs, with a blank line
  // between them.
  comments: css(quote, { fontSize: "lg", "& p + p": { marginTop: "1lh" } }),
  list: css({ margin: "0", paddingInlineStart: "5", "& li + li": { marginTop: "3" } }),
  muted: css({ color: "text.muted", fontSize: "sm" }),
};

type Props = {
  registration: Registration;
  /**
   * For reviewers: show what is missing ("None") instead of leaving it out, so a reviewer sees
   * the gaps.
   */
  review?: boolean;
  /** The definition's emendations, shown in the Definition section (Arts. 15.8–15.14). */
  emendations?: EmendationRegistration[];
};

/**
 * A record's main sections, the same on its public page and its review page: Definition,
 * Conservation or Suppression, Published in, Replaced name, Preexisting name, Reference
 * phylogenies, Diagnostic apomorphies, Comments.
 */
export function RecordSections({ registration, review = false, emendations = [] }: Props) {
  const { definition, publication, authorComments, status } = registration;
  const { specifiers, crownClade, referencePhylogenies: phylogenies } = definition;
  const preexisting =
    registration.kind === "name" && registration.name.type === "converted"
      ? registration.name.preexisting
      : undefined;
  /** The preexisting name as originally spelled, if not as converted: "Panbiota". */
  const originalForm =
    registration.kind === "name" &&
    preexisting &&
    preexisting.spelling !== registration.name.spelling
      ? preexisting.spelling
      : undefined;
  const replacement =
    registration.kind === "name" && registration.name.type === "replacement"
      ? registration.name
      : undefined;
  const conservation = registration.kind === "name" ? registration.name.conservation : undefined;
  const none = <p className={styles.muted}>None.</p>;

  return (
    <>
      <section className={recordSection} aria-labelledby="definition">
        <h2 id="definition">Definition</h2>
        {definition.text || definition.qualifyingClause ? (
          // The qualifying clause is part of the definition (Art. 11.12), so it is quoted with it.
          <blockquote className={styles.definition}>
            {definition.text ? (
              <p>
                <Inline text={definition.text} />
              </p>
            ) : (
              review && none
            )}
            {definition.qualifyingClause && (
              <div className={styles.clause}>
                <p className={styles.clauseLabel}>Qualifying clause</p>
                <p>
                  <Inline text={definition.qualifyingClause} />
                </p>
              </div>
            )}
          </blockquote>
        ) : (
          review && none
        )}
        <dl className={cx(styles.fields, styles.definitionFields)}>
          <dt>Type</dt>
          <dd>{definitionTypeName(definition)}</dd>
          {(review || crownClade || specifiers.length > 0) && (
            <>
              <dt>Specifiers</dt>
              <dd>
                {crownClade || specifiers.length > 0 ? (
                  <ul className={specifierList}>
                    {crownClade && <CrownClade {...crownClade} />}
                    {specifiers.map((specifier, i) => (
                      <Specifier key={i} specifier={specifier} />
                    ))}
                  </ul>
                ) : (
                  "None"
                )}
              </dd>
            </>
          )}
          {definition.extantMeaning && (
            // For a crown-clade definition, if its authors specify it (Arts. 9.11, 9.12).
            <>
              <dt>What “extant” means</dt>
              <dd>
                <Inline text={definition.extantMeaning} />
              </dd>
            </>
          )}
          <Emendations emendations={emendations} />
        </dl>
      </section>

      {conservation && (
        // Arts. 15.2–15.7, 22.7.
        <section className={recordSection} aria-labelledby="conservation">
          <h2 id="conservation">
            {conservation.status === "conserved" ? "Conservation" : "Suppression"}
          </h2>
          <ConservationFields conservation={conservation} fieldsClassName={styles.fields} />
        </section>
      )}

      {(review || publication) && (
        <section className={recordSection} aria-labelledby="protologue">
          <h2 id="protologue">{status === "published" ? "Published in" : "To be published in"}</h2>
          {publication ? (
            <p>
              <Citation publication={publication} />
            </p>
          ) : (
            none
          )}
          {status === "registered" && (
            <p className={styles.muted}>
              <Provisions text="This name is registered but its publication has not been confirmed, so its registration number is temporary. It is not established until the work is published (Arts. 7.2, 8.1)." />
            </p>
          )}
        </section>
      )}

      {replacement && (
        // Art. 13.7; App. A: "For a replacement name: replaced name*".
        <section className={recordSection} aria-labelledby="replaced">
          <h2 id="replaced">Replaced name</h2>
          <dl className={styles.fields}>
            <dt>Name</dt>
            <dd>
              <ReplacedName {...replacement.replaced} />
            </dd>
            {replacement.replaced.publication.title ||
            replacement.replaced.publication.authors.length > 0 ? (
              <>
                <dt>Published in</dt>
                <dd>
                  <Citation publication={replacement.replaced.publication} />
                </dd>
              </>
            ) : (
              review && (
                <>
                  <dt>Published in</dt>
                  <dd>None</dd>
                </>
              )
            )}
          </dl>
        </section>
      )}

      {preexisting && (
        <section className={recordSection} aria-labelledby="preexisting">
          <h2 id="preexisting">Preexisting name</h2>
          <dl className={styles.fields}>
            {originalForm && (
              <>
                <dt>Original form</dt>
                <dd>
                  <i>{originalForm}</i>
                </dd>
              </>
            )}
            {preexisting.parenthetical && (
              <>
                <dt>Parenthetical author</dt>
                <dd>
                  {[peopleNames(preexisting.parenthetical.authors), preexisting.parenthetical.year]
                    .filter(Boolean)
                    .join(" ")}
                </dd>
              </>
            )}
            {/* Only when it isn't simply the publication's authors, e.g. "Cuvier in Cuvier &
                Valenciennes" (ICZN Art. 50.1.1). */}
            {peopleNames(preexisting.authors) !== peopleNames(preexisting.publication.authors) &&
              (review || preexisting.authors.length > 0) && (
                <>
                  <dt>Author</dt>
                  <dd>{peopleNames(preexisting.authors) || "None"}</dd>
                </>
              )}
            {(review || preexisting.code) && (
              <>
                <dt>Code</dt>
                <dd>
                  {!preexisting.code || preexisting.code === "none" ? (
                    "None"
                  ) : (
                    <CodeName code={preexisting.code} full />
                  )}
                </dd>
              </>
            )}
            {preexisting.publication.title || preexisting.publication.authors.length > 0 ? (
              <>
                <dt>Published in</dt>
                <dd>
                  <Citation publication={preexisting.publication} />
                </dd>
              </>
            ) : (
              review && (
                <>
                  <dt>Published in</dt>
                  <dd>None</dd>
                </>
              )
            )}
            {preexisting.taxonomicRecords?.length ? (
              <>
                <dt>In databases</dt>
                <dd>
                  <TaxonomicRecords records={preexisting.taxonomicRecords} />
                </dd>
              </>
            ) : null}
          </dl>
        </section>
      )}

      {(review || phylogenies.length > 0) && (
        <section className={recordSection} aria-labelledby="phylogenies">
          <h2 id="phylogenies">Reference phylogenies</h2>
          {phylogenies.length > 0 ? (
            <ol className={styles.list}>
              {phylogenies.map((phylogeny, i) => (
                <Phylogeny key={i} phylogeny={phylogeny} />
              ))}
            </ol>
          ) : (
            none
          )}
        </section>
      )}

      {definition.apomorphyStatement && (
        // Instead of, or as well as, a reference phylogeny (Art. 9.13).
        <section className={recordSection} aria-labelledby="apomorphies">
          <h2 id="apomorphies">Diagnostic apomorphies</h2>
          <p>
            <Inline text={definition.apomorphyStatement} />
          </p>
        </section>
      )}

      {authorComments && (
        <section className={recordSection} aria-labelledby="comments">
          <h2 id="comments">Comments</h2>
          {/* In paragraphs, separated by blank lines. */}
          <blockquote className={styles.comments}>
            {authorComments.split(/\n\s*\n/).map((paragraph, i) => (
              <p key={i}>
                <Inline text={paragraph} />
              </p>
            ))}
          </blockquote>
        </section>
      )}
    </>
  );
}
