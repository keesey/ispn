import { css, cx } from "@ispn/ui/css";
import { button, container } from "@ispn/ui/recipes";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth, orcidUrl, signInAvailable, signOut, type Role } from "@/auth";

export const metadata: Metadata = {
  title: "Your account",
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
};

/** The signed-in person's account. Submissions will be listed here. */
export default async function AccountPage() {
  const session = signInAvailable ? await auth() : null;
  if (!session?.user) redirect("/sign-in?callbackUrl=/account");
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
      <form
        className={styles.form}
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
  );
}
