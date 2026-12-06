import { db, submitterIds, type Submitter } from "@ispn/regnum-db";
import { notFound, redirect } from "next/navigation";
import { auth, signInAvailable } from "@/auth";
import { actor } from "@/lib/reviewer";

/**
 * The signed-in person, for the submission pages and actions: anyone signed in may submit.
 * Anyone not signed in is sent to sign in and back. Until sign-in is set up here, the pages
 * don't exist (names are still registered on the old application).
 *
 * `submitter` says whose registrations are theirs: their own, and those of the old RegNum
 * accounts they have claimed.
 */
export async function requireSubmitter(returnTo: string) {
  if (!signInAvailable) notFound();
  const session = await auth();
  if (!session?.user) redirect(`/account?callbackUrl=${encodeURIComponent(returnTo)}`);
  const id = actor(session.user);
  const submitter: Submitter = { id, ids: await submitterIds(db(), id) };
  return { ...session.user, submitter };
}
