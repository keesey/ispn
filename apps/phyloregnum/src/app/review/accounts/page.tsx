import { db, loadLegacyAccounts } from "@ispn/regnum-db";
import { css, cx } from "@ispn/ui/css";
import { button, container, note } from "@ispn/ui/recipes";
import type { Metadata } from "next";
import Link from "next/link";
import { orcidUrl } from "@/auth";
import { formatDate } from "@/lib/dates";
import { legacyErrorMessage } from "@/lib/legacy-messages";
import { requireAdmin } from "@/lib/reviewer";
import { linkAccountAction } from "./actions";

export const metadata: Metadata = {
  title: "Old accounts",
  robots: { index: false, follow: false },
};

/** Always current: administrators act on what they see. */
export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<{ error?: string; done?: string; show?: string }> };

const styles = {
  page: css({ paddingBlock: "12" }),
  title: css({ textStyle: "title", color: "heading" }),
  lede: css({ marginTop: "2", color: "text.muted", maxWidth: "measure" }),
  message: css({ marginTop: "6" }),
  filters: css({ display: "flex", gap: "4", marginTop: "6", fontSize: "sm" }),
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
  number: css({ fontVariantNumeric: "tabular-nums" }),
  muted: css({ color: "text.muted" }),
  form: css({ display: "flex", flexWrap: "wrap", gap: "2", alignItems: "center" }),
  input: css({
    width: "13rem",
    paddingInline: "2",
    paddingBlock: "1",
    border: "1px solid {colors.border}",
    borderRadius: "sm",
    fontVariantNumeric: "tabular-nums",
  }),
};

const METHODS = {
  email: "claimed by email",
  orcid: "claimed through ORCID record",
  admin: "linked",
} as const;

/**
 * Old RegNum accounts, for administrators: who had them, what they submitted, and who holds them
 * now. An administrator can link one to an ORCID iD, for an address that no longer works or a
 * submitter without an account, or unlink it.
 */
export default async function OldAccountsPage({ searchParams }: Props) {
  await requireAdmin("/review/accounts");
  const query = await searchParams;
  const { show } = query;
  const error = legacyErrorMessage(query.error);
  const done = Number(query.done) || undefined;
  const all = await loadLegacyAccounts(db());
  const accounts = show === "all" ? all : all.filter((a) => a.registrations > 0);
  const claimed = all.filter((a) => a.claimedBy).length;

  return (
    <div className={cx(container(), styles.page)}>
      <h1 className={styles.title}>Old accounts</h1>
      <p className={styles.lede}>
        Accounts from the old RegNum. Their submissions belong to whoever holds the account now:
        someone who proved the email address on file (by a link sent there, or because their ORCID
        record lists it, verified), or whom an administrator linked. {claimed} of {all.length} are
        held.
      </p>
      {error && (
        <aside role="alert" className={cx(note(), styles.message)}>
          <p>{error}</p>
        </aside>
      )}
      {done && (
        <aside role="status" className={cx(note(), styles.message)}>
          <p>Old account {done} updated.</p>
        </aside>
      )}
      <nav className={styles.filters} aria-label="Show">
        {show === "all" ? (
          <Link href="/review/accounts">Only accounts with submissions</Link>
        ) : (
          <Link href="/review/accounts?show=all">All {all.length} accounts</Link>
        )}
      </nav>
      <table className={styles.table}>
        <thead>
          <tr>
            <th>Old id</th>
            <th>Name and email</th>
            <th>Last signed in</th>
            <th>Submissions</th>
            <th>Held by</th>
          </tr>
        </thead>
        <tbody>
          {accounts.map((a) => {
            const name = [a.given, a.family].filter(Boolean).join(" ");
            const orcid = a.claimedBy?.replace(/^orcid:/, "");
            return (
              <tr key={a.id} id={`account-${a.id}`}>
                <td className={styles.number}>{a.id}</td>
                <td>
                  {name || <span className={styles.muted}>No account in the old database</span>}
                  {a.email && <div className={styles.muted}>{a.email}</div>}
                  {a.institution && <div className={styles.muted}>{a.institution}</div>}
                </td>
                <td>
                  {a.lastSignInAt ? formatDate(a.lastSignInAt.toISOString().slice(0, 10)) : "—"}
                </td>
                <td className={styles.number}>
                  {a.registrations}
                  {a.unfinished > 0 && (
                    <div className={styles.muted}>{a.unfinished} unfinished</div>
                  )}
                </td>
                <td>
                  {orcid && (
                    <p>
                      <a href={orcidUrl(orcid)}>{orcid}</a>{" "}
                      <span className={styles.muted}>
                        ({METHODS[a.claimMethod ?? "admin"]}
                        {a.claimedAt && `, ${formatDate(a.claimedAt.toISOString().slice(0, 10))}`})
                      </span>
                    </p>
                  )}
                  <form action={linkAccountAction} className={styles.form}>
                    <input type="hidden" name="account" value={a.id} />
                    {orcid && <input type="hidden" name="replace" value="1" />}
                    <input
                      name="orcid"
                      aria-label={`ORCID iD to link old account ${a.id} to`}
                      placeholder="0000-0000-0000-0000"
                      required
                      className={styles.input}
                    />
                    <button type="submit" className={button()}>
                      {orcid ? "Move" : "Link"}
                    </button>
                  </form>
                  {orcid && (
                    <form action={linkAccountAction} className={styles.form}>
                      <input type="hidden" name="account" value={a.id} />
                      <input type="hidden" name="unlink" value="1" />
                      <button type="submit" className={button({ variant: "secondary" })}>
                        Unlink
                      </button>
                    </form>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
