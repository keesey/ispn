// RegNum's database: Drizzle tables (from the model in @ispn/regnum-schema), and the connection.
export * as tables from "./schema.ts";
export { createDb, db, type Db } from "./client.ts";
export {
  insertRegistration,
  loadEmendationsOf,
  loadPublicEmendations,
  loadPublicRegistrations,
  loadRegistration,
  loadRegistrations,
  PUBLIC_STATUSES,
  type PublicEmendation,
  type PublicRegistration,
} from "./registrations.ts";
export {
  crownCladeName,
  EDITABLE_STATUSES,
  findSameSpelling,
  loadSubmissions,
  saveDraft,
  savePublication,
  submitRegistration,
  SubmissionError,
  type SameSpelling,
  type Submitter,
} from "./submissions.ts";
export {
  CLAIM_LINK_LIFETIME_MS,
  claimableByEmails,
  claimLegacyAccountByOrcid,
  legacyAccountsOf,
  LegacyClaimError,
  legacySubmitterId,
  linkLegacyAccount,
  loadLegacyAccounts,
  MAX_CLAIM_REQUESTS_PER_DAY,
  redeemLegacyClaim,
  requestLegacyClaim,
  submitterIds,
  upsertLegacyAccounts,
  type LegacyAccount,
  type LegacyAccountImport,
  type LegacyClaimErrorCode,
} from "./legacy.ts";
export {
  changeStatus,
  countByStatus,
  loadForReview,
  REVIEW_TRANSITIONS,
  TransitionError,
} from "./review.ts";
export { loadTaxonomicNamespaces, type TaxonomicNamespace } from "./taxonomic.ts";
