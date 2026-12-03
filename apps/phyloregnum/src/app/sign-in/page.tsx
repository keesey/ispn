import { css, cx } from "@ispn/ui/css";
import { button, container, note } from "@ispn/ui/recipes";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth, signIn, signInAvailable } from "@/auth";

export const metadata: Metadata = {
  title: "Sign in",
  robots: { index: false, follow: false },
};

const styles = {
  page: css({ paddingBlock: "12", maxWidth: "measure" }),
  title: css({ textStyle: "title", color: "heading" }),
  lede: css({ marginTop: "4", color: "text.muted" }),
  form: css({ marginTop: "8" }),
  note: css({ marginTop: "8" }),
};

type Props = { searchParams: Promise<{ callbackUrl?: string }> };

/** Only paths on this site, so the sign-in can't be used to send people elsewhere. */
function safeReturn(path: string | undefined): string {
  return path && path.startsWith("/") && !path.startsWith("//") ? path : "/account";
}

export default async function SignInPage({ searchParams }: Props) {
  const returnTo = safeReturn((await searchParams).callbackUrl);
  // Only ask for the session where sign-in is set up; Auth.js needs its secret to read one.
  if (signInAvailable && (await auth())?.user) redirect(returnTo);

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
            await signIn("orcid", { redirectTo: returnTo });
          }}
        >
          <button type="submit" className={button()}>
            Sign in with ORCID
          </button>
        </form>
      ) : (
        <aside className={cx(note(), styles.note)}>
          <p>
            Sign-in is not set up on this server yet. Use the{" "}
            <a href="https://www.phyloregnum.org/login">current RegNum</a> to register names.
          </p>
        </aside>
      )}
    </div>
  );
}
