import { db, EDITABLE_STATUSES, loadSubmissions } from "@ispn/regnum-db";
import type { RegistrationStatus } from "@ispn/regnum-schema";
import { css, cx } from "@ispn/ui/css";
import { button, container, note } from "@ispn/ui/recipes";
import type { Metadata } from "next";
import Link from "next/link";
import { formatDate } from "@/lib/dates";
import { recordPath } from "@/lib/records";
import { requireSubmitter } from "@/lib/submitter";

export const metadata: Metadata = {
  title: "Your registrations",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

/** Each status as the submitter sees it. */
const STATUSES: Record<RegistrationStatus, string> = {
  draft: "Draft",
  submitted: "Awaiting review",
  returned: "Returned to you",
  registered: "Registered, not yet published",
  published: "Published",
  rejected: "Rejected",
  withdrawn: "Withdrawn",
};

const styles = {
  page: css({ paddingBlock: "12" }),
  heading: css({
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "4",
  }),
  title: css({ textStyle: "title", color: "heading" }),
  message: css({ marginTop: "6" }),
  empty: css({ marginTop: "8", color: "text.muted" }),
  list: css({ marginTop: "8", padding: "0", listStyle: "none" }),
  item: css({
    display: "grid",
    gridTemplateColumns: { base: "1fr", md: "minmax(0, 1fr) auto" },
    gap: "2",
    paddingBlock: "4",
    borderTop: "1px solid {colors.border}",
    _last: { borderBottom: "1px solid {colors.border}" },
  }),
  name: css({ fontFamily: "serif", fontSize: "lg", fontStyle: "italic", color: "heading" }),
  muted: css({ color: "text.muted", fontSize: "sm" }),
  actions: css({ display: "flex", flexWrap: "wrap", gap: "2", alignItems: "start" }),
  comment: css({ marginTop: "1", fontSize: "sm", maxWidth: "measure" }),
};

type Props = { searchParams: Promise<{ submitted?: string }> };

/** The signed-in person's registrations: drafts to finish, and what became of the rest. */
export default async function SubmissionsPage({ searchParams }: Props) {
  const { submitterId } = await requireSubmitter("/submit");
  const { submitted } = await searchParams;
  const registrations = await loadSubmissions(db(), submitterId);

  return (
    <div className={cx(container(), styles.page)}>
      <div className={styles.heading}>
        <h1 className={styles.title}>Your registrations</h1>
        <Link href="/submit/new" className={button()}>
          Register a name
        </Link>
      </div>
      {submitted && (
        <aside className={cx(note(), styles.message)} role="status">
          Submitted. Reviewers will check it and register it, or return it to you with comments.
        </aside>
      )}
      {registrations.length === 0 ? (
        <p className={styles.empty}>You haven&rsquo;t registered any names yet.</p>
      ) : (
        <ul className={styles.list}>
          {registrations.map((r) => {
            const spelling = r.kind === "name" ? r.name.spelling : "";
            const last = r.history.at(-1);
            const editable = EDITABLE_STATUSES.includes(r.status);
            const isPublic =
              r.kind === "name" &&
              r.number &&
              (r.status === "registered" || r.status === "published");
            return (
              <li key={r.id} className={styles.item}>
                <div>
                  <div className={styles.name}>{spelling || "(unnamed)"}</div>
                  <div className={styles.muted}>
                    {STATUSES[r.status]}
                    {r.number && ` · No. ${r.number.value}`}
                    {last && ` · ${formatDate(last.at.slice(0, 10))}`}
                  </div>
                  {r.status === "returned" && last?.comment && (
                    <p className={styles.comment}>Reviewer&rsquo;s comments: {last.comment}</p>
                  )}
                </div>
                <div className={styles.actions}>
                  {editable && (
                    <Link
                      href={`/submit/${r.id}`}
                      className={button({
                        variant: r.status === "returned" ? "primary" : "secondary",
                      })}
                    >
                      {r.status === "returned" ? "Revise" : "Continue"}
                    </Link>
                  )}
                  {r.status === "registered" && (
                    <Link href={`/submit/${r.id}`} className={button()}>
                      Edit record
                    </Link>
                  )}
                  {isPublic && (
                    <Link
                      href={recordPath({ number: r.number!.value, name: spelling })}
                      className={button({ variant: "secondary" })}
                    >
                      View record
                    </Link>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
