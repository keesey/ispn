import { db, loadEmendationsOf, loadRegistration, REVIEW_TRANSITIONS } from "@ispn/regnum-db";
import {
  checkRegistration,
  isWebUrl,
  missingFromPublication,
  type Annotation,
  type Author,
  type Registration,
  type RegistrationStatus,
} from "@ispn/regnum-schema";
import { css, cx } from "@ispn/ui/css";
import { button, container, note } from "@ispn/ui/recipes";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { Citation } from "@/components/Citation";
import { Inline } from "@/components/Inline";
import { Provisions } from "@/components/Provisions";
import { RecordSections, recordSection } from "@/components/RecordSections";
import { specifierList } from "@/components/Specifiers";
import { formatDate } from "@/lib/dates";
import { isRegistrationId } from "@/lib/ids";
import { nameString, personName, recordPath } from "@/lib/records";
import { requireReviewer } from "@/lib/reviewer";
import { changeStatusAction } from "../actions";
import { reviewErrorMessage } from "../messages";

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
  Record<
    RegistrationStatus,
    {
      label: string;
      explain: string;
      /** The comment field's label: what to say, and whether it is optional. */
      comment: string;
      reason: boolean;
      primary?: boolean;
    }
  >
> = {
  registered: {
    label: "Register",
    explain:
      "Accept the submission. It keeps its number, which is temporary until the work is published (Art. 8.1), and appears publicly as not yet published.",
    comment: "Note on registering (optional)",
    reason: false,
    primary: true,
  },
  returned: {
    label: "Return to submitter",
    explain: "Send it back for changes. Say what needs changing.",
    comment: "What needs changing",
    reason: true,
  },
  rejected: {
    label: "Reject",
    explain: "Decline it. Say why.",
    comment: "Reason for rejecting",
    reason: true,
  },
  published: {
    label: "Confirm publication",
    explain:
      "The work is published and its definition matches the registered one: the number becomes permanent (Art. 8.1).",
    comment: "Note on confirming publication (optional)",
    reason: false,
    primary: true,
  },
  withdrawn: {
    label: "Withdraw",
    explain: "At the authors' request, before publication (Art. 8.2). Say why.",
    comment: "Reason for withdrawing",
    reason: true,
  },
};

const styles = {
  page: css({ paddingBlock: "12" }),
  // The name, then its status, as the name page shows "Not yet published".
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
  badge: css({
    paddingInline: "2.5",
    paddingBlock: "0.5",
    borderRadius: "full",
    background: "surface.tint",
    color: "brand",
    fontWeight: "600",
  }),
  nameString: css({
    marginTop: "2",
    maxWidth: "measure",
    color: "text.muted",
    fontFamily: "serif",
    fontSize: "lg",
  }),
  layout: css({
    display: "grid",
    gridTemplateColumns: { base: "1fr", lg: "minmax(0, 2fr) minmax(0, 1fr)" },
    gap: { base: "10", lg: "12" },
    marginTop: "10",
    alignItems: "start",
  }),
  muted: css({ color: "text.muted", fontSize: "sm" }),
  issue: css({ "& strong": { color: "warning" } }),
  sidebar: css({ display: "grid", gap: "6", alignContent: "start" }),
  aside: css({
    padding: "5",
    border: "1px solid {colors.border}",
    borderRadius: "card",
    fontSize: "sm",
    "& h2": { marginBottom: "3", color: "heading", fontFamily: "serif", fontSize: "lg" },
  }),
  // As the name page's Registration box.
  registration: css({
    display: "grid",
    gap: "3",
    margin: "0",
    "& dt": { color: "text.muted", fontWeight: "600" },
    "& dd": { margin: "0", overflowWrap: "anywhere" },
  }),
  authors: css({ margin: "0", padding: "0", listStyle: "none", "& li + li": { marginTop: "1" } }),
  action: css({
    "& + &": { marginTop: "5", paddingTop: "5", borderTop: "1px solid {colors.border}" },
    "& p": { marginBottom: "2", color: "text.muted" },
    "& label": { display: "block", marginBottom: "1", color: "heading", fontWeight: "600" },
    "& textarea": {
      display: "block",
      width: "100%",
      minHeight: "16",
      marginBottom: "2",
      padding: "2",
      border: "1px solid {colors.border.control}",
      borderRadius: "control",
      font: "inherit",
    },
  }),
  address: css({ color: "text.muted", whiteSpace: "pre-line" }),
  history: css({
    margin: "0",
    padding: "0",
    listStyle: "none",
    "& li + li": { marginTop: "3" },
  }),
  message: css({ marginTop: "6" }),
};

/** What each kind of annotation records. */
const ANNOTATION_KINDS: Record<Annotation["kind"], string> = {
  "definition-corrected": "Definition corrected",
  "protologue-error": "Error in the protologue",
  "spelling-corrected": "Spelling corrected",
  conservation: "Conservation or suppression",
  other: "Note",
};

/** Authors with every contact detail they gave (App. A), which only reviewers see. */
function AuthorList({ authors }: { authors: Author[] }) {
  if (!authors.length) return <>None</>;
  return (
    <ul className={styles.authors}>
      {authors.map((a, i) => (
        <li key={i}>
          {personName(a)}
          {a.email && <div className={styles.muted}>{a.email}</div>}
          {a.orcid && <div className={styles.muted}>ORCID {a.orcid}</div>}
          {a.mailingAddress && <div className={styles.address}>{a.mailingAddress}</div>}
          {a.phone && <div className={styles.muted}>Phone {a.phone}</div>}
          {a.fax && <div className={styles.muted}>Fax {a.fax}</div>}
          {a.homepage && (
            <div className={styles.muted}>
              {isWebUrl(a.homepage) ? <a href={a.homepage}>{a.homepage}</a> : a.homepage}
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}

/** "a", "a and b", "a, b and c". */
function listOf(items: string[]): string {
  return items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;
}

/** A registration by number, or by id for one without a number. */
async function find(key: string): Promise<Registration | undefined> {
  if (/^\d+$/.test(key)) return loadRegistration(db(), { number: Number(key) });
  return isRegistrationId(key) ? loadRegistration(db(), { id: key }) : undefined;
}

/** A registration as a reviewer sees it: the whole record, its problems, its history. */
export default async function ReviewRegistrationPage({ params, searchParams }: Props) {
  const { key } = await params;
  const query = await searchParams;
  const error = reviewErrorMessage(query.error);
  const doneStatus = Object.hasOwn(STATUSES, query.done ?? "")
    ? STATUSES[query.done as RegistrationStatus]
    : undefined;
  const path = `/review/${key}`;
  await requireReviewer(path);
  const r = await find(key);
  if (!r) notFound();
  const emendations = r.kind === "name" ? await loadEmendationsOf(db(), r.id) : [];
  const nominalAuthors =
    r.kind === "name" && r.name.type === "replacement" ? r.name.nominalAuthors : undefined;

  const name = r.kind === "name" ? r.name.spelling || "(unnamed)" : "Emendation";
  const { issues } = checkRegistration(r);
  const transitions = REVIEW_TRANSITIONS[r.status] ?? [];
  const publicPage =
    r.kind === "name" && r.number && (r.status === "registered" || r.status === "published")
      ? recordPath({ number: r.number.value, name: r.name.spelling })
      : undefined;
  // Publication can't be confirmed until the reference to it is filled out (Arts. 8.1, 9.16).
  const unconfirmable = missingFromPublication(r.publication);
  const last = r.history.at(-1);
  const statusDate = last ? last.at.slice(0, 10) : r.registeredOn;

  return (
    <article className={cx(container(), styles.page)}>
      <header>
        <Breadcrumbs items={[{ href: "/review", label: "Review" }]} />
        <div className={styles.heading}>
          <h1 className={styles.title}>{name}</h1>
          <span className={styles.badge}>{STATUSES[r.status]}</span>
        </div>
        {r.kind === "name" && (
          <p className={styles.nameString}>
            <Inline text={nameString({ registration: r })} />
          </p>
        )}
      </header>

      {error && (
        <aside className={cx(note(), styles.message)} role="alert">
          <p>{error}</p>
        </aside>
      )}
      {doneStatus && !error && (
        <aside className={cx(note(), styles.message)} role="status">
          <p>Now {doneStatus.toLowerCase()}.</p>
        </aside>
      )}

      <div className={styles.layout}>
        <div>
          <section className={recordSection} aria-labelledby="issues">
            <h2 id="issues">Validator</h2>
            {issues.length === 0 ? (
              <p>No problems found.</p>
            ) : (
              <ul className={specifierList}>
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
          <RecordSections registration={r} review emendations={emendations} />
          <section className={recordSection} aria-labelledby="annotations">
            <h2 id="annotations">Annotations</h2>
            {r.annotations.length ? (
              <ul className={specifierList}>
                {r.annotations.map((a, i) => (
                  <li key={i}>
                    <strong>{ANNOTATION_KINDS[a.kind]}</strong>,{" "}
                    <time dateTime={a.date}>{formatDate(a.date)}</time>: <Inline text={a.text} />
                    {a.source && (
                      <div>
                        Source: <Citation publication={a.source} />
                      </div>
                    )}
                    <div className={styles.muted}>{a.by}</div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className={styles.muted}>None.</p>
            )}
          </section>
        </div>

        <div className={styles.sidebar}>
          {transitions.length > 0 && (
            <aside className={styles.aside} aria-labelledby="actions">
              <h2 id="actions">Actions</h2>
              {transitions.map((to) => {
                const action = ACTIONS[to]!;
                const blocked = to === "published" && unconfirmable.length > 0;
                return (
                  <form key={to} action={changeStatusAction} className={styles.action}>
                    <input type="hidden" name="id" value={r.id} />
                    <input type="hidden" name="to" value={to} />
                    <input type="hidden" name="back" value={path} />
                    <p id={`${to}-explain`}>
                      <Provisions text={action.explain} />
                    </p>
                    {blocked && (
                      <p id={`${to}-blocked`} role="note">
                        {r.publication
                          ? `First fill out the publication's ${listOf(unconfirmable)}.`
                          : "First add the publication."}
                      </p>
                    )}
                    <label htmlFor={`${to}-comment`}>{action.comment}</label>
                    <textarea
                      id={`${to}-comment`}
                      name="comment"
                      aria-describedby={`${to}-explain`}
                      required={action.reason}
                      disabled={blocked}
                    />
                    <button
                      type="submit"
                      disabled={blocked}
                      aria-describedby={blocked ? `${to}-blocked` : undefined}
                      className={button({ variant: action.primary ? undefined : "secondary" })}
                    >
                      {action.label}
                    </button>
                  </form>
                );
              })}
            </aside>
          )}
          <aside className={styles.aside} aria-labelledby="registration">
            <h2 id="registration">Registration</h2>
            <dl className={styles.registration}>
              <div>
                <dt>Registration number</dt>
                <dd>
                  {r.number
                    ? `${r.number.value} (${r.number.permanent ? "permanent" : "temporary"})`
                    : "None yet"}
                </dd>
              </div>
              <div>
                <dt>{STATUSES[r.status]}</dt>
                <dd>{statusDate && <time dateTime={statusDate}>{formatDate(statusDate)}</time>}</dd>
              </div>
              <div>
                <dt>{nominalAuthors ? "Definitional authors" : "Authors"}</dt>
                <dd>
                  <AuthorList authors={r.definitionalAuthors} />
                </dd>
              </div>
              {nominalAuthors && (
                // A replacement name's own authors (Art. 19.3), with contact details (App. A).
                <div>
                  <dt>Authors of the replacement name</dt>
                  <dd>
                    <AuthorList authors={nominalAuthors} />
                  </dd>
                </div>
              )}
              <div>
                <dt>Submitted by</dt>
                <dd>{r.submitterId}</dd>
              </div>
              <div>
                <dt>UUID</dt>
                <dd>
                  <code>{r.id}</code>
                </dd>
              </div>
              {publicPage && (
                <div>
                  <dt>Public page</dt>
                  <dd>
                    <Link href={publicPage}>{publicPage}</Link>
                  </dd>
                </div>
              )}
            </dl>
          </aside>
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
