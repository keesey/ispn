import type { LegacyClaimErrorCode } from "@ispn/regnum-db";

/**
 * What to say when claiming or linking an old RegNum account fails. Actions pass the code in the
 * page's address (?error=code), and pages show only these messages, so a link can't put words of
 * its own on the page.
 */
export const LEGACY_ERRORS = {
  "too-many-requests": "You've asked for too many links today. Try again tomorrow.",
  "not-your-link":
    "This link isn't valid for you. Sign in with the ORCID iD you used when you asked for it.",
  "link-used": "This link has already been used.",
  "link-expired": "This link has expired. Ask for a new one.",
  "already-claimed": "That account has already been claimed.",
  "held-by-someone-else": "That account belongs to someone else. Unlink it first, or move it.",
  "no-such-account": "No such account.",
  "not-on-orcid-record":
    "Your ORCID record doesn't list that account's address as public and verified (any more).",
  "not-orcid": "That isn't an ORCID iD (0000-0000-0000-0000).",
  "not-email": "That isn't an email address.",
} as const satisfies Record<LegacyClaimErrorCode | "not-orcid" | "not-email", string>;

export type LegacyError = keyof typeof LEGACY_ERRORS;

export function legacyErrorMessage(code: string | undefined): string | undefined {
  return code && Object.hasOwn(LEGACY_ERRORS, code)
    ? LEGACY_ERRORS[code as LegacyError]
    : undefined;
}
