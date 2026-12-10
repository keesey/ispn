import { claimableByEmails, db, legacyAccountsOf } from "@ispn/regnum-db";
import { SUPPORT_EMAIL } from "@ispn/ui";
import { css, cx } from "@ispn/ui/css";
import { button, container, note } from "@ispn/ui/recipes";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { auth, orcidUrl, signIn, signInAvailable, signOut, type Role } from "@/auth";
import { formatDate } from "@/lib/dates";
import { legacyErrorMessage } from "@/lib/legacy-messages";
import { mailAvailable } from "@/lib/mail";
import { verifiedPublicEmails } from "@/lib/orcid";
import { actor, canReview } from "@/lib/reviewer";
import { claimByOrcidAction, requestClaimAction } from "./actions";

export const metadata: Metadata = {
  title: "Account",
  robots: { index: false, follow: false },
};

const ROLES: Record<Role, string> = {
  user: "Submitter",
  reviewer: "Reviewer",
  admin: "Administrator",
};

const styles = {
  page: css({ paddingBlock: "12", maxWidth: "measure" }),
  title: css({ textStyle: "title", color: "heading" }),
  lede: css({ marginTop: "4", color: "text.muted" }),
  fields: css({
    display: "grid",
    gridTemplateColumns: "max-content minmax(0, 1fr)",
    columnGap: "4",
    rowGap: "2",
    marginTop: "8",
    "& dt": { color: "text.muted", fontSize: "sm", fontWeight: "600", paddingTop: "0.5" },
    "& dd": { margin: "0" },
  }),
  form: css({ marginTop: "8" }),
  actions: css({ display: "flex", flexWrap: "wrap", gap: "3", marginTop: "8" }),
  section: css({ marginTop: "12", "& > * + *": { marginTop: "3" } }),
  heading: css({ fontFamily: "serif", fontSize: "xl", fontWeight: "600", color: "heading" }),
  list: css({ paddingInlineStart: "5", listStyle: "disc" }),
  muted: css({ color: "text.muted" }),
  claim: css({ display: "flex", flexWrap: "wrap", gap: "2", alignItems: "end" }),
  claimable: css({ "& > li + li": { marginTop: "2" } }),
  label: css({ display: "grid", gap: "1", fontSize: "sm", fontWeight: "600" }),
  input: css({
    width: "20rem",
    maxWidth: "100%",
    paddingInline: "2",
    paddingBlock: "1.5",
    border: "1px solid {colors.border}",
    borderRadius: "sm",
    fontWeight: "400",
  }),
};

type Props = { searchParams: Promise<{ callbackUrl?: string; claim?: string; error?: string }> };

/** Only paths on this site, so the page can't be used to send people elsewhere after sign-in. */
function safeReturn(path: string | undefined): string | undefined {
  return path && path.startsWith("/") && !path.startsWith("//") ? path : undefined;
}

/**
 * The account page: the signed-in person's ORCID iD and role, or, for anyone else, sign-in with
 * ORCID. Pages that need sign-in send people here with ?callbackUrl= to come back to afterwards.
 */
export default async function AccountPage({ searchParams }: Props) {
  const query = await searchParams;
  const returnTo = safeReturn(query.callbackUrl);
  // Only ask for the session where sign-in is set up; Auth.js needs its secret to read one.
  const session = signInAvailable ? await auth() : null;

  if (!session?.user) {
    return (
      <div className={cx(container(), styles.page)}>
        <h1 className={styles.title}>Sign in</h1>
        <p className={styles.lede}>
          RegNum uses your ORCID iD to identify you. If you don&rsquo;t have one, ORCID will let you
          create one for free.
        </p>
        {signInAvailable ? (
          <form
            className={styles.form}
            action={async () => {
              "use server";
              await signIn("orcid", { redirectTo: returnTo ?? "/account" });
            }}
          >
            <button type="submit" className={button()}>
              Sign in with ORCID
            </button>
          </form>
        ) : (
          <aside className={cx(note(), styles.form)}>
            <p>
              Sign-in is not set up on this server yet. Use the{" "}
              <a href="https://www.phyloregnum.org/login">current RegNum</a> to register names.
            </p>
          </aside>
        )}
      </div>
    );
  }

  // Signed in, and sent here by a page that needs it: go back there.
  if (returnTo) redirect(returnTo);

  const { name, orcid, role } = session.user;
  // Old accounts the person holds, and unclaimed ones whose address their ORCID record lists.
  const [oldAccounts, claimable] = await Promise.all([
    legacyAccountsOf(db(), actor(session.user)),
    verifiedPublicEmails(orcid).then((emails) => claimableByEmails(db(), emails)),
  ]);
  const error = legacyErrorMessage(query.error);
  return (
    <div className={cx(container(), styles.page)}>
      <h1 className={styles.title}>{name ?? "Your account"}</h1>
      <dl className={styles.fields}>
        <dt>ORCID iD</dt>
        <dd>
          <a href={orcidUrl(orcid)}>{orcidUrl(orcid)}</a>
        </dd>
        <dt>Role</dt>
        <dd>{ROLES[role]}</dd>
      </dl>
      <div className={styles.actions}>
        {canReview(role) && (
          <Link href="/review" className={button()}>
            Review queue
          </Link>
        )}
        <Link href="/submit" className={button()}>
          Your registrations
        </Link>
        {role === "admin" && (
          <Link href="/review/accounts" className={button({ variant: "secondary" })}>
            Old accounts
          </Link>
        )}
        <form
          action={async () => {
            "use server";
            await signOut({ redirectTo: "/" });
          }}
        >
          <button type="submit" className={button({ variant: "secondary" })}>
            Sign out
          </button>
        </form>
      </div>
      <section className={styles.section} aria-labelledby="old-accounts">
        <h2 id="old-accounts" className={styles.heading}>
          Old RegNum accounts
        </h2>
        {oldAccounts.length ? (
          <>
            <p>The registrations these accounts submitted are yours:</p>
            <ul className={styles.list}>
              {oldAccounts.map((a) => (
                <li key={a.id}>
                  {a.email ?? `Account ${a.id}`}
                  {a.claimedAt && (
                    <span className={styles.muted}>
                      {" "}
                      ({a.claimMethod === "admin" ? "linked" : "claimed"}{" "}
                      {formatDate(a.claimedAt.toISOString().slice(0, 10))})
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </>
        ) : (
          !claimable.length && (
            <p>
              If you had an account on the old RegNum, claim it to see and finish what you submitted
              there.
            </p>
          )
        )}
        {claimable.length > 0 && (
          <>
            <p>
              Your ORCID record lists the email address of{" "}
              {claimable.length === 1 ? "an old account" : "old accounts"}. Claim{" "}
              {claimable.length === 1 ? "it" : "them"} to see and finish what you submitted there:
            </p>
            <ul className={styles.claimable}>
              {claimable.map((a) => (
                <li key={a.id}>
                  <form action={claimByOrcidAction} className={styles.claim}>
                    <input type="hidden" name="account" value={a.id} />
                    <span>
                      {a.email}
                      {(a.given || a.family) && (
                        <span className={styles.muted}>
                          {" "}
                          ({[a.given, a.family].filter(Boolean).join(" ")})
                        </span>
                      )}
                    </span>
                    <button type="submit" className={button()}>
                      Claim
                    </button>
                  </form>
                </li>
              ))}
            </ul>
          </>
        )}
        {query.claim === "sent" && (
          <aside role="status" className={note()}>
            <p>
              If an unclaimed account has that address, we&rsquo;ve sent it a link. Open it while
              signed in with this ORCID iD.
            </p>
          </aside>
        )}
        {query.claim === "done" && (
          <aside role="status" className={note()}>
            <p>Claimed. Its registrations are listed with yours.</p>
          </aside>
        )}
        {error && (
          <aside role="alert" className={note()}>
            <p>{error}</p>
          </aside>
        )}
        {mailAvailable ? (
          <form action={requestClaimAction} className={styles.claim}>
            <label className={styles.label}>
              Email address you used on the old RegNum
              <input
                type="email"
                name="email"
                required
                autoComplete="email"
                className={styles.input}
              />
            </label>
            <button type="submit" className={button({ variant: "secondary" })}>
              Send a link
            </button>
          </form>
        ) : null}
        <p className={styles.muted}>
          {mailAvailable ? "Or add" : "To claim an old account, add"} its email address to{" "}
          <a href={orcidUrl(orcid)}>your ORCID record</a>, verified and visible to everyone, then
          reload this page.{" "}
          {!mailAvailable && (
            <>
              If you no longer have that address, write to the{" "}
              <a href={`mailto:${SUPPORT_EMAIL}`}>RegNum administrators</a> to have the account
              linked.
            </>
          )}
        </p>
      </section>
    </div>
  );
}
