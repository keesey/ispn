import { notFound, redirect } from "next/navigation";
import { auth, signInAvailable } from "@/auth";
import { actor } from "@/lib/reviewer";

/**
 * The signed-in person, for the submission pages and actions: anyone signed in may submit.
 * Anyone not signed in is sent to sign in and back. Until sign-in is set up here, the pages
 * don't exist (names are still registered on the old application).
 */
export async function requireSubmitter(returnTo: string) {
  if (!signInAvailable) notFound();
  const session = await auth();
  if (!session?.user) redirect(`/account?callbackUrl=${encodeURIComponent(returnTo)}`);
  return { ...session.user, submitterId: actor(session.user) };
}
