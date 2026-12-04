import { css, cx } from "@ispn/ui/css";
import { button, container, note } from "@ispn/ui/recipes";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { auth, orcidUrl, signIn, signInAvailable, signOut, type Role } from "@/auth";
import { canReview } from "@/lib/reviewer";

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
};

type Props = { searchParams: Promise<{ callbackUrl?: string }> };

/** Only paths on this site, so the page can't be used to send people elsewhere after sign-in. */
function safeReturn(path: string | undefined): string | undefined {
  return path && path.startsWith("/") && !path.startsWith("//") ? path : undefined;
}

/**
 * The account page: the signed-in person's ORCID iD and role, or, for anyone else, sign-in with
 * ORCID. Pages that need sign-in send people here with ?callbackUrl= to come back to afterwards.
 */
export default async function AccountPage({ searchParams }: Props) {
  const returnTo = safeReturn((await searchParams).callbackUrl);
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
    </div>
  );
}
