import { countByStatus, db, loadForReview } from "@ispn/regnum-db";
import { checkRegistration, type RegistrationStatus } from "@ispn/regnum-schema";
import { css, cx } from "@ispn/ui/css";
import { container } from "@ispn/ui/recipes";
import type { Metadata } from "next";
import Link from "next/link";
import { formatDate } from "@/lib/dates";
import { requireReviewer } from "@/lib/reviewer";

export const metadata: Metadata = {
  title: "Review",
  robots: { index: false, follow: false },
};

/** Always current: reviewers act on what they see. */
export const dynamic = "force-dynamic";

/** The queue's tabs: what each shows. */
const TABS = [
  { key: "submitted", label: "Awaiting review", statuses: ["submitted"] },
  { key: "registered", label: "Not yet published", statuses: ["registered"] },
  { key: "returned", label: "Returned", statuses: ["returned"] },
  { key: "closed", label: "Rejected or withdrawn", statuses: ["rejected", "withdrawn"] },
] as const satisfies readonly { key: string; label: string; statuses: RegistrationStatus[] }[];

type Props = { searchParams: Promise<{ tab?: string }> };

const styles = {
  page: css({ paddingBlock: "12" }),
  title: css({ textStyle: "title", color: "heading" }),
  lede: css({ marginTop: "2", color: "text.muted" }),
  tabs: css({
    display: "flex",
    flexWrap: "wrap",
    gap: "1",
    marginTop: "8",
    borderBottom: "1px solid {colors.border}",
  }),
  tab: css({
    paddingInline: "3",
    paddingBlock: "2",
    marginBottom: "-1px",
    borderBottom: "2px solid transparent",
    color: "text.muted",
    textDecoration: "none",
    "&[aria-current=page]": { borderColor: "brand", color: "heading", fontWeight: "600" },
  }),
  count: css({ marginInlineStart: "1.5", fontSize: "sm", color: "text.muted" }),
  table: css({
    width: "100%",
    marginTop: "6",
    borderCollapse: "collapse",
    fontSize: "sm",
    "& th": {
      paddingBlock: "2",
      paddingInlineEnd: "4",
      color: "text.muted",
      fontWeight: "600",
      textAlign: "start",
      borderBottom: "1px solid {colors.border}",
    },
    "& td": {
      paddingBlock: "2",
      paddingInlineEnd: "4",
      borderBottom: "1px solid {colors.border}",
      verticalAlign: "top",
    },
  }),
  name: css({ fontFamily: "serif", fontSize: "md", fontStyle: "italic" }),
  number: css({ fontVariantNumeric: "tabular-nums" }),
  issues: css({ color: "warning", fontWeight: "600" }),
  none: css({ marginTop: "8", color: "text.muted" }),
};

/** The review queue: submissions and registrations by status, most recently changed first. */
export default async function ReviewPage({ searchParams }: Props) {
  const { tab: tabKey } = await searchParams;
  const tab = TABS.find((t) => t.key === tabKey) ?? TABS[0];
  await requireReviewer(`/review?tab=${tab.key}`);

  const [counts, registrations] = await Promise.all([
    countByStatus(db()),
    loadForReview(db(), tab.statuses),
  ]);

  return (
    <div className={cx(container(), styles.page)}>
      <h1 className={styles.title}>Review</h1>
      <p className={styles.lede}>
        Registrations by status. Open one to see its record, what the validator finds, and its
        history, and to change its status.
      </p>
      <nav className={styles.tabs} aria-label="Statuses">
        {TABS.map((t) => (
          <Link
            key={t.key}
            href={`/review?tab=${t.key}`}
            className={styles.tab}
            aria-current={t.key === tab.key ? "page" : undefined}
          >
            {t.label}
            <span className={styles.count}>
              <span className={css({ srOnly: true })}>: </span>
              {t.statuses.reduce((n, s) => n + (counts[s] ?? 0), 0).toLocaleString("en")}
            </span>
          </Link>
        ))}
      </nav>
      {registrations.length === 0 ? (
        <p className={styles.none}>None.</p>
      ) : (
        <table className={styles.table}>
          <thead>
            <tr>
              <th>No.</th>
              <th>Name</th>
              <th>Last change</th>
              <th>Submitted by</th>
              <th>Validator</th>
            </tr>
          </thead>
          <tbody>
            {registrations.map((r) => {
              const errors = checkRegistration(r).issues.filter((i) => i.severity === "error");
              const last = r.history.at(-1)?.at;
              return (
                <tr key={r.id}>
                  <td className={styles.number}>{r.number?.value ?? "—"}</td>
                  <td>
                    <Link href={`/review/${r.number?.value ?? r.id}`} className={styles.name}>
                      {r.kind === "name" ? r.name.spelling || "(unnamed)" : "Emendation"}
                    </Link>
                  </td>
                  <td>{last ? formatDate(last.slice(0, 10)) : "—"}</td>
                  <td>{r.submitterId}</td>
                  <td>
                    {errors.length ? (
                      <span className={styles.issues}>
                        {errors.length} {errors.length === 1 ? "problem" : "problems"}
                      </span>
                    ) : (
                      "No problems"
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </div>
  );
}
