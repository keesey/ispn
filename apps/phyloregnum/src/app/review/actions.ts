"use server";

import { changeStatus, db, loadRegistration, TransitionError } from "@ispn/regnum-db";
import { missingFromPublication, RegistrationStatus } from "@ispn/regnum-schema";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isRegistrationId } from "@/lib/ids";
import { forgetRecords } from "@/lib/records";
import { actor, requireReviewer } from "@/lib/reviewer";
import type { ReviewError } from "./messages";

/** Changes that must say why: the submitter or authors are told (App. A; Art. 8.2). */
const NEED_REASON: RegistrationStatus[] = ["returned", "rejected", "withdrawn"];

/** Back to the review page with why the change didn't happen (messages.ts). */
function fail(page: string, code: ReviewError): never {
  redirect(`${page}?error=${code}`);
}

/**
 * A reviewer changes a registration's status (form fields: id, to, comment, back: the review
 * page to return to). The public pages are refreshed, as a registration may appear on or leave
 * them.
 */
export async function changeStatusAction(formData: FormData) {
  const back = String(formData.get("back") ?? "/review");
  const page = back.startsWith("/review") ? back : "/review";
  const user = await requireReviewer(page);

  const id = String(formData.get("id") ?? "");
  if (!isRegistrationId(id)) fail(page, "missing");
  const to = RegistrationStatus.safeParse(formData.get("to"));
  const comment = String(formData.get("comment") ?? "").trim();
  if (!to.success) fail(page, "status");
  if (NEED_REASON.includes(to.data) && !comment) fail(page, "reason");

  if (to.data === "published") {
    // The form disables this until the publication is filled out (Arts. 8.1, 9.16).
    const r = await loadRegistration(db(), { id });
    if (r && missingFromPublication(r.publication).length) fail(page, "publication");
  }

  let failed = false;
  try {
    await changeStatus(db(), { id, to: to.data, by: actor(user), comment });
  } catch (e) {
    if (!(e instanceof TransitionError)) throw e;
    failed = true;
  }
  if (failed) fail(page, "transition");

  forgetRecords();
  revalidatePath("/", "layout");
  redirect(`${page}?done=${to.data}`);
}
