// RegNum data model, validation and OpenAPI description (plan, section 6).
// The model is designed from PhyloCode Article 8 and Appendix A; see docs/regnum-schema.md.
// Zod schemas and the types inferred from them share names, e.g. Registration.
export * from "./model.ts";
export {
  checkCrownClade,
  checkRegistration,
  checkSpelling,
  isWebUrl,
  missingFromPublication,
  validateRegistration,
  type Issue,
} from "./validate.ts";
export { registrationJsonSchema } from "./jsonSchema.ts";
export { linkedRecord, recordsFromLinks } from "./links.ts";
// The interim snapshot of the current site's public records, until the database replaces it.
export type * from "./snapshot.ts";
