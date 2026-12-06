import { css, cx } from "@ispn/ui/css";
import { button, container, note } from "@ispn/ui/recipes";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { auth, orcidUrl, signInAvailable } from "@/auth";
import { legacyErrorMessage } from "@/lib/legacy-messages";
import { redeemClaimAction } from "../../actions";

export const metadata: Metadata = {
  title: "Claim your old account",
  robots: { index: false, follow: false },
};

const styles = {
  page: css({ paddingBlock: "12", maxWidth: "measure" }),
  title: css({ textStyle: "title", color: "heading" }),
  lede: css({ marginTop: "4" }),
  message: css({ marginTop: "6" }),
  form: css({ marginTop: "8" }),
};

type Props = { params: Promise<{ token: string }>; searchParams: Promise<{ error?: string }> };

/**
 * Where a claim link from email leads. Claiming takes a button press, not just opening the page:
 * mail scanners open links, and must not claim anything.
 */
export default async function ClaimPage({ params, searchParams }: Props) {
  if (!signInAvailable) notFound();
  const { token } = await params;
  const error = legacyErrorMessage((await searchParams).error);
  const session = await auth();
  if (!session?.user) {
    redirect(`/account?callbackUrl=${encodeURIComponent(`/account/claim/${token}`)}`);
  }
  const { orcid } = session.user;

  return (
    <div className={cx(container(), styles.page)}>
      <h1 className={styles.title}>Claim your old account</h1>
      <p className={styles.lede}>
        The old RegNum account and the registrations it submitted will belong to the ORCID iD you
        are signed in with, <a href={orcidUrl(orcid)}>{orcidUrl(orcid)}</a>.
      </p>
      {error && (
        <aside role="alert" className={cx(note(), styles.message)}>
          <p>{error}</p>
        </aside>
      )}
      <form action={redeemClaimAction} className={styles.form}>
        <input type="hidden" name="token" value={token} />
        <button type="submit" className={button()}>
          Claim the account
        </button>
      </form>
    </div>
  );
}
