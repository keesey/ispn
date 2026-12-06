"use server";

import { db, LegacyClaimError, linkLegacyAccount } from "@ispn/regnum-db";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { LegacyError } from "@/lib/legacy-messages";
import { actor, parseOrcid, requireAdmin } from "@/lib/reviewer";

const PAGE = "/review/accounts";

/**
 * An administrator links an old RegNum account to a person by ORCID iD, or unlinks it (form
 * fields: account, orcid, replace, unlink). For an address that no longer works, or a submitter
 * the old database had no account for.
 */
export async function linkAccountAction(formData: FormData) {
  const user = await requireAdmin(PAGE);
  const accountId = Number(formData.get("account"));
  const unlink = formData.get("unlink") === "1";
  const orcid = unlink ? undefined : parseOrcid(String(formData.get("orcid") ?? ""));
  const back = (query: string) => `${PAGE}?${query}#account-${accountId}`;
  if (!Number.isInteger(accountId)) redirect(`${PAGE}?error=no-such-account`);
  if (!unlink && !orcid) redirect(back("error=not-orcid"));

  let error: LegacyError | undefined;
  try {
    await linkLegacyAccount(db(), {
      accountId,
      actor: orcid ? `orcid:${orcid}` : null,
      by: actor(user),
      replace: formData.get("replace") === "1",
    });
  } catch (e) {
    if (!(e instanceof LegacyClaimError)) throw e;
    error = e.code;
  }
  revalidatePath(PAGE);
  redirect(back(error ? `error=${error}` : `done=${accountId}`));
}
