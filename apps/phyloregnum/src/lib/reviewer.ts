import { notFound, redirect } from "next/navigation";
import { auth, signInAvailable, type Role } from "@/auth";

/** Roles that may review submissions. */
const REVIEWERS: Role[] = ["reviewer", "admin"];

export function canReview(role: Role | undefined): boolean {
  return !!role && REVIEWERS.includes(role);
}

/**
 * The signed-in reviewer, for pages and actions only reviewers may use. Anyone not signed in is
 * sent to sign in and back; anyone else gets "not found", so the pages don't advertise themselves.
 */
export async function requireReviewer(returnTo: string) {
  if (!signInAvailable) notFound();
  const session = await auth();
  if (!session?.user) redirect(`/account?callbackUrl=${encodeURIComponent(returnTo)}`);
  if (!canReview(session.user.role)) notFound();
  return session.user;
}

/** Who made a change, in a status event: the reviewer's ORCID iD, until accounts are stored. */
export const actor = (user: { orcid: string }) => `orcid:${user.orcid}`;
