"use server";

import {
  claimLegacyAccountByOrcid,
  CLAIM_LINK_LIFETIME_MS,
  db,
  LegacyClaimError,
  redeemLegacyClaim,
  requestLegacyClaim,
} from "@ispn/regnum-db";
import { revalidatePath } from "next/cache";
import { notFound, redirect } from "next/navigation";
import { auth, signInAvailable } from "@/auth";
import type { LegacyError } from "@/lib/legacy-messages";
import { mailAvailable, sendMail, siteOrigin } from "@/lib/mail";
import { verifiedPublicEmails } from "@/lib/orcid";
import { actor } from "@/lib/reviewer";

async function requireSignedIn(returnTo: string) {
  if (!signInAvailable) notFound();
  const session = await auth();
  if (!session?.user) redirect(`/account?callbackUrl=${encodeURIComponent(returnTo)}`);
  return session.user;
}

/**
 * Asks for a link to claim an old RegNum account (form field: email). The link goes to that
 * address only if an unclaimed account has it; the page says the same either way, so it can't
 * be used to find out who had an account.
 */
export async function requestClaimAction(formData: FormData) {
  const user = await requireSignedIn("/account");
  if (!mailAvailable) notFound();
  const email = String(formData.get("email") ?? "").trim();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) redirect("/account?error=not-email#old-accounts");

  let error: LegacyError | undefined;
  try {
    const claim = await requestLegacyClaim(db(), actor(user), email);
    if (claim) {
      const link = `${await siteOrigin()}/account/claim/${claim.token}`;
      const hours = CLAIM_LINK_LIFETIME_MS / (60 * 60 * 1000);
      await sendMail({
        to: email,
        subject: "Claim your old RegNum account",
        text: [
          `Someone signed in to RegNum with the ORCID iD ${user.orcid} asked to take over the old RegNum account with this email address, and the registrations it submitted.`,
          `If that was you, open this link while signed in with that ORCID iD. It works once, for ${hours === 1 ? "an hour" : `${hours} hours`}:`,
          link,
          "If it wasn't you, ignore this email. Nothing changes unless the link is opened.",
        ].join("\n\n"),
      });
    }
  } catch (e) {
    if (!(e instanceof LegacyClaimError)) throw e;
    error = e.code;
  }
  redirect(error ? `/account?error=${error}#old-accounts` : "/account?claim=sent#old-accounts");
}

/** Claims an old account with the link's token (form field: token), as the signed-in person. */
export async function redeemClaimAction(formData: FormData) {
  const token = String(formData.get("token") ?? "");
  const page = `/account/claim/${encodeURIComponent(token)}`;
  const user = await requireSignedIn(page);
  let error: LegacyError | undefined;
  try {
    await redeemLegacyClaim(db(), actor(user), token);
  } catch (e) {
    if (!(e instanceof LegacyClaimError)) throw e;
    error = e.code;
  }
  if (error) redirect(`${page}?error=${error}`);
  revalidatePath("/submit");
  redirect("/account?claim=done#old-accounts");
}

/**
 * Claims an old account whose address the signed-in person's ORCID record lists, public and
 * verified (form field: account). The record is read again here, not taken from the form.
 */
export async function claimByOrcidAction(formData: FormData) {
  const user = await requireSignedIn("/account");
  const accountId = Number(formData.get("account"));
  let error: LegacyError | undefined;
  if (!Number.isInteger(accountId)) error = "no-such-account";
  else {
    try {
      const emails = await verifiedPublicEmails(user.orcid);
      await claimLegacyAccountByOrcid(db(), actor(user), accountId, emails);
    } catch (e) {
      if (!(e instanceof LegacyClaimError)) throw e;
      error = e.code;
    }
  }
  if (error) redirect(`/account?error=${error}#old-accounts`);
  revalidatePath("/submit");
  redirect("/account?claim=done#old-accounts");
}
