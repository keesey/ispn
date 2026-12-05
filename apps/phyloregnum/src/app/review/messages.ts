/**
 * Why a reviewer's change of status didn't happen. The action passes the code in the review page's
 * address (?error=reason), and the page shows the message: only these messages, so a link can't
 * put words of its own on a reviewer's page.
 */
export const REVIEW_ERRORS = {
  missing: "No such registration.",
  status: "Unknown status.",
  reason: "Please give a reason.",
  publication: "Fill out the publication before confirming it.",
  transition:
    "That change can't be made from its current status. Another reviewer may have acted on it.",
} as const;

export type ReviewError = keyof typeof REVIEW_ERRORS;

export function reviewErrorMessage(code: string | undefined): string | undefined {
  return code && Object.hasOwn(REVIEW_ERRORS, code)
    ? REVIEW_ERRORS[code as ReviewError]
    : undefined;
}
