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

/** The signed-in administrator, for what only administrators may do; as requireReviewer. */
export async function requireAdmin(returnTo: string) {
  const user = await requireReviewer(returnTo);
  if (user.role !== "admin") notFound();
  return user;
}

/** An ORCID iD as typed or pasted, bare or as its URL; undefined if it isn't one. */
export function parseOrcid(value: string): string | undefined {
  const match = value
    .trim()
    .match(/^(?:https?:\/\/(?:sandbox\.)?orcid\.org\/)?(\d{4}-\d{4}-\d{4}-\d{3}[\dX])$/i);
  return match?.[1]!.toUpperCase();
}

/** Who made a change, in a status event: the reviewer's ORCID iD, until accounts are stored. */
export const actor = (user: { orcid: string }) => `orcid:${user.orcid}`;
