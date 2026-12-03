import { db, loadRegistration, REVIEW_TRANSITIONS } from "@ispn/regnum-db";
import {
  checkRegistration,
  type Registration,
  type RegistrationStatus,
  type Specifier,
} from "@ispn/regnum-schema";
import { css, cx } from "@ispn/ui/css";
import { button, container, note } from "@ispn/ui/recipes";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Citation } from "@/components/Citation";
import { Inline } from "@/components/Inline";
import { formatDate } from "@/lib/dates";
import { definitionTypeName, peopleNames, personName, recordPath } from "@/lib/records";
import { requireReviewer } from "@/lib/reviewer";
import { changeStatusAction } from "../actions";

export const metadata: Metadata = {
  title: "Review",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

type Props = {
  params: Promise<{ key: string }>;
  searchParams: Promise<{ error?: string; done?: string }>;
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

/** What each action does, for its button and explanation. */
const ACTIONS: Partial<
  Record<RegistrationStatus, { label: string; explain: string; reason: boolean; primary?: boolean }>
> = {
  registered: {
    label: "Register",
    explain:
      "Accept the submission. It keeps its number, which is temporary until the work is published (Art. 8.1), and appears publicly as not yet published.",
    reason: false,
    primary: true,
  },
  returned: {
    label: "Return to submitter",
    explain: "Send it back for changes. Say what needs changing.",
    reason: true,
  },
  rejected: {
    label: "Reject",
    explain: "Decline it. Say why.",
    reason: true,
  },
  published: {
    label: "Confirm publication",
    explain:
      "The work is published and its definition matches the registered one: the number becomes permanent (Art. 8.1).",
    reason: false,
    primary: true,
  },
  withdrawn: {
    label: "Withdraw",
    explain: "At the authors' request, before publication (Art. 8.2). Say why.",
    reason: true,
  },
};

const styles = {
  page: css({ paddingBlock: "12" }),
  crumbs: css({ color: "text.muted", fontSize: "sm" }),
  title: css({ marginTop: "2", textStyle: "title", color: "heading", fontStyle: "italic" }),
  meta: css({
    display: "flex",
    flexWrap: "wrap",
    gap: "2",
    alignItems: "center",
    marginTop: "3",
    color: "text.muted",
    fontSize: "sm",
  }),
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
  }),
  definition: css({
    margin: "0",
    paddingInlineStart: "5",
    borderInlineStart: "3px solid {colors.brand}",
    fontFamily: "serif",
    fontSize: "lg",
    lineHeight: "1.5",
  }),
  fields: css({
    display: "grid",
    gridTemplateColumns: "max-content minmax(0, 1fr)",
    columnGap: "4",
    rowGap: "2",
    margin: "0",
    marginTop: "4",
    "& dt": { color: "text.muted", fontSize: "sm", fontWeight: "600", paddingTop: "0.5" },
    "& dd": { margin: "0" },
  }),
  list: css({ margin: "0", paddingInlineStart: "5", "& li + li": { marginTop: "2" } }),
  muted: css({ color: "text.muted", fontSize: "sm" }),
  issue: css({ "& strong": { color: "warning" } }),
  aside: css({
    padding: "5",
    border: "1px solid {colors.border}",
    borderRadius: "card",
    fontSize: "sm",
    "& + &": { marginTop: "6" },
    "& h2": { marginBottom: "3", color: "heading", fontFamily: "serif", fontSize: "lg" },
  }),
  action: css({
    "& + &": { marginTop: "5", paddingTop: "5", borderTop: "1px solid {colors.border}" },
    "& p": { marginBottom: "2", color: "text.muted" },
    "& textarea": {
      display: "block",
      width: "100%",
      minHeight: "16",
      marginBottom: "2",
      padding: "2",
      border: "1px solid {colors.border}",
      borderRadius: "control",
      font: "inherit",
    },
  }),
  history: css({
    margin: "0",
    padding: "0",
    listStyle: "none",
    "& li + li": { marginTop: "3" },
  }),
  message: css({ marginTop: "6" }),
};

/** A registration by number, or by id for one without a number. */
async function find(key: string): Promise<Registration | undefined> {
  return loadRegistration(db(), /^\d+$/.test(key) ? { number: Number(key) } : { id: key });
}

function SpecifierItem({ s }: { s: Specifier }) {
  const tags = [s.role, s.extant === undefined ? undefined : s.extant ? "extant" : "extinct"]
    .filter(Boolean)
    .join(", ");
  let text: React.ReactNode;
  switch (s.kind) {
    case "species": {
      const cited = [s.authors, s.year].filter(Boolean).join(" ");
      text = (
        <>
          <Inline text={s.name} /> {s.parenthetical && cited ? `(${cited})` : cited}
          {s.code && ` (${s.code})`}
        </>
      );
      break;
    }
    case "specimen":
      text = (
        <>
          Specimen{" "}
          {s.typifies ? (
            <>
              ({s.typifies.typeKind ?? "type"} of <Inline text={s.typifies.name} />)
            </>
          ) : (
            [s.repository, s.collectionData].filter(Boolean).join(" ")
          )}
        </>
      );
      break;
    case "apomorphy":
      text = (
        <>
          Apomorphy: <Inline text={s.name ?? s.description} />
        </>
      );
      break;
  }
  return (
    <li>
      {text} <span className={styles.muted}>— {tags}</span>
    </li>
  );
}

/** A registration as a reviewer sees it: the whole record, its problems, its history. */
export default async function ReviewRegistrationPage({ params, searchParams }: Props) {
  const { key } = await params;
  const { error, done } = await searchParams;
  const path = `/review/${key}`;
  await requireReviewer(path);
  const r = await find(key);
  if (!r) notFound();

  const name = r.kind === "name" ? r.name.spelling || "(unnamed)" : "Emendation";
  const { issues } = checkRegistration(r);
  const transitions = REVIEW_TRANSITIONS[r.status] ?? [];
  const preexisting =
    r.kind === "name" && r.name.type === "converted" ? r.name.preexisting : undefined;
  const publicPage =
    r.kind === "name" && r.number && (r.status === "registered" || r.status === "published")
      ? recordPath({ number: r.number.value, name: r.name.spelling })
      : undefined;

  return (
    <article className={cx(container(), styles.page)}>
      <p className={styles.crumbs}>
        <Link href="/review">Review</Link>
      </p>
      <h1 className={styles.title}>{name}</h1>
      <p className={styles.meta}>
        <span className={styles.badge}>{STATUSES[r.status]}</span>
        {r.number && (
          <span>
            No. {r.number.value} ({r.number.permanent ? "permanent" : "temporary"})
          </span>
        )}
        {r.registeredOn && <span>· registered {formatDate(r.registeredOn)}</span>}
        <span>· submitted by {r.submitterId}</span>
        {publicPage && (
          <span>
            · <Link href={publicPage}>public page</Link>
          </span>
        )}
      </p>

      {error && (
        <aside className={cx(note(), styles.message)} role="alert">
          <p>{error}</p>
        </aside>
      )}
      {done && !error && (
        <aside className={cx(note(), styles.message)} role="status">
          <p>Now {STATUSES[done as RegistrationStatus]?.toLowerCase() ?? done}.</p>
        </aside>
      )}

      <div className={styles.layout}>
        <div>
          <section className={styles.section} aria-labelledby="issues">
            <h2 id="issues">Validator</h2>
            {issues.length === 0 ? (
              <p>No problems found.</p>
            ) : (
              <ul className={styles.list}>
                {issues.map((issue, i) => (
                  <li key={i} className={styles.issue}>
                    <strong>{issue.severity === "error" ? "Error" : "Warning"}</strong> (
                    {issue.provision}): {issue.message}{" "}
                    <span className={styles.muted}>{issue.path}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className={styles.section} aria-labelledby="definition">
            <h2 id="definition">Definition</h2>
            {r.definition.text ? (
              <blockquote className={styles.definition}>
                <Inline text={r.definition.text} />
              </blockquote>
            ) : (
              <p className={styles.muted}>None.</p>
            )}
            <dl className={styles.fields}>
              <dt>Type</dt>
              <dd>{definitionTypeName(r.definition)}</dd>
              {r.definition.qualifyingClause && (
                <>
                  <dt>Qualifying clause</dt>
                  <dd>
                    <Inline text={r.definition.qualifyingClause} />
                  </dd>
                </>
              )}
              <dt>Specifiers</dt>
              <dd>
                {r.definition.specifiers.length || r.definition.crownClade ? (
                  <ul className={styles.list}>
                    {r.definition.crownClade && (
                      <li>Crown clade no. {r.definition.crownClade.number ?? "?"}</li>
                    )}
                    {r.definition.specifiers.map((s, i) => (
                      <SpecifierItem key={i} s={s} />
                    ))}
                  </ul>
                ) : (
                  "None"
                )}
              </dd>
              <dt>Reference phylogenies</dt>
              <dd>
                {r.definition.referencePhylogenies.length ? (
                  <ol className={styles.list}>
                    {r.definition.referencePhylogenies.map((p, i) => (
                      <li key={i}>
                        {p.figure && `Fig. ${p.figure} in `}
                        {p.publication ? <Citation publication={p.publication} /> : p.url}
                      </li>
                    ))}
                  </ol>
                ) : (
                  "None"
                )}
              </dd>
              {r.definition.apomorphyStatement && (
                <>
                  <dt>Apomorphies</dt>
                  <dd>
                    <Inline text={r.definition.apomorphyStatement} />
                  </dd>
                </>
              )}
            </dl>
          </section>

          <section className={styles.section} aria-labelledby="publication">
            <h2 id="publication">Publication</h2>
            <dl className={styles.fields}>
              <dt>Protologue</dt>
              <dd>{r.publication ? <Citation publication={r.publication} /> : "None"}</dd>
              <dt>Authors</dt>
              <dd>
                {r.definitionalAuthors.length ? (
                  <ul className={styles.list}>
                    {r.definitionalAuthors.map((a, i) => (
                      <li key={i}>
                        {personName(a)}
                        {a.email && <span className={styles.muted}> · {a.email}</span>}
                        {a.orcid && <span className={styles.muted}> · ORCID {a.orcid}</span>}
                      </li>
                    ))}
                  </ul>
                ) : (
                  "None"
                )}
              </dd>
              {preexisting && (
                <>
                  <dt>Preexisting name</dt>
                  <dd>
                    {peopleNames(preexisting.authors) || "(no author)"}
                    {preexisting.code && ` (${preexisting.code})`}
                    {preexisting.publication.title && (
                      <>
                        {": "}
                        <Citation publication={preexisting.publication} />
                      </>
                    )}
                  </dd>
                </>
              )}
              {r.authorComments && (
                <>
                  <dt>Comments</dt>
                  <dd>
                    <Inline text={r.authorComments} />
                  </dd>
                </>
              )}
            </dl>
          </section>
        </div>

        <div>
          {transitions.length > 0 && (
            <aside className={styles.aside} aria-labelledby="actions">
              <h2 id="actions">Actions</h2>
              {transitions.map((to) => {
                const action = ACTIONS[to]!;
                return (
                  <form key={to} action={changeStatusAction} className={styles.action}>
                    <input type="hidden" name="id" value={r.id} />
                    <input type="hidden" name="to" value={to} />
                    <input type="hidden" name="back" value={path} />
                    <p>{action.explain}</p>
                    <textarea
                      name="comment"
                      aria-label={action.reason ? "Reason" : "Note (optional)"}
                      placeholder={action.reason ? "Reason" : "Note (optional)"}
                      required={action.reason}
                    />
                    <button
                      type="submit"
                      className={button({ variant: action.primary ? undefined : "secondary" })}
                    >
                      {action.label}
                    </button>
                  </form>
                );
              })}
            </aside>
          )}
          <aside className={styles.aside} aria-labelledby="history">
            <h2 id="history">History</h2>
            {r.history.length ? (
              <ol className={styles.history}>
                {[...r.history].reverse().map((e, i) => (
                  <li key={i}>
                    <strong>{STATUSES[e.to]}</strong> {formatDate(e.at.slice(0, 10))}
                    <div className={styles.muted}>{e.by}</div>
                    {e.comment && <div>{e.comment}</div>}
                  </li>
                ))}
              </ol>
            ) : (
              <p className={styles.muted}>None recorded.</p>
            )}
          </aside>
        </div>
      </div>
    </article>
  );
}
