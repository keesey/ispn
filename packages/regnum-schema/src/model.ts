import { z } from "zod";

/**
 * The RegNum data model, as Zod schemas, designed from the PhyloCode (version 6): Article 8
 * (registration), Appendix A (registration procedures and data fields), and the articles they
 * depend on. Descriptions cite the provisions they come from; see docs/regnum-schema.md.
 *
 * The schemas give the shape of the data, and the TypeScript types are inferred from them. The
 * Code's requirements (which fields are mandatory, which specifiers suit which definition) are
 * checked by validateRegistration in validate.ts, so an incomplete draft still parses.
 *
 * Conventions:
 * - Text that may contain taxon names (titles, definitions, comments) is inline Markdown:
 *   _underscores_ for italics.
 * - Dates are ISO 8601: "2020-04-29", or "2020-04" / "2020" when only that is known.
 * - Fields described as PRIVATE are never shown publicly or returned by the public API.
 */

export const IsoDate = z
  .string()
  .regex(/^\d{4}(-\d{2}(-\d{2})?)?$/, "Use YYYY, YYYY-MM or YYYY-MM-DD.")
  .describe('ISO 8601 date: "2020-04-29", "2020-04" or "2020".');
export type IsoDate = z.infer<typeof IsoDate>;

/**
 * The rank-based codes governing species names and preexisting names: zoological, botanical
 * (algae, fungi and plants; formerly ICBN), prokaryote, virus, and cultivated plant nomenclature.
 */
export const RankBasedCode = z
  .enum(["ICZN", "ICNafp", "ICNP", "ICVCN", "ICNCP"])
  .describe("A rank-based code of nomenclature.");
export type RankBasedCode = z.infer<typeof RankBasedCode>;

// ── People, publications, links ────────────────────────────────────────────────────────────

export const PersonName = z.object({
  family: z.string().describe("Surname, in full (Art. 9.16)."),
  given: z.string().optional().describe("Given names or initials."),
  suffix: z.string().optional().describe('"Jr.", "II", …'),
});
export type PersonName = z.infer<typeof PersonName>;

/** An author of a registration: their name, and contact details (App. A). */
export const Author = PersonName.extend({
  orcid: z.string().optional(),
  email: z.string().describe("Mandatory (App. A). PRIVATE."),
  mailingAddress: z.string().optional().describe("App. A. PRIVATE."),
  phone: z.string().optional().describe("App. A. PRIVATE."),
  fax: z.string().optional().describe("App. A. PRIVATE."),
  homepage: z.string().optional().describe("App. A. PRIVATE."),
});
export type Author = z.infer<typeof Author>;

/**
 * A bibliographic reference, with everything Art. 9.16 requires of a "direct and unambiguous"
 * citation: authors' surnames in full and initials, year, title, journal, editors, book title,
 * and pages. (A reference phylogeny names its figure or tree itself.)
 */
export const Publication = z.object({
  type: z.enum(["article", "chapter", "book", "thesis", "decision", "other"]),
  authors: z.array(PersonName),
  date: z
    .string()
    .optional()
    .describe(
      'Year, or a fuller date when known: the publication date (Art. 5). ISO 8601, as IsoDate ("2020-04-29", "2020-04" or "2020"); checked by validateRegistration, so a draft with a mistyped date still saves.',
    ),
  yearSuffix: z
    .string()
    .optional()
    .describe(
      'Distinguishes works by the same authors in the same year: the "b" of "1825b". One lowercase letter; checked by validateRegistration.',
    ),
  title: z.string().describe("Inline Markdown."),
  journal: z.string().optional(),
  volume: z.string().optional(),
  issue: z.string().optional(),
  bookTitle: z.string().optional().describe("For a chapter."),
  editors: z.array(PersonName).optional().describe("For a chapter."),
  seriesEditors: z
    .array(PersonName)
    .optional()
    .describe("Editors of the series the book or volume belongs to."),
  edition: z.string().optional(),
  publisher: z.string().optional(),
  place: z.string().optional(),
  pages: z.string().optional().describe("Pages of an article or chapter, or the page(s) cited."),
  doi: z.string().optional(),
  isbn: z.string().optional().describe("For a book or chapter: the book's ISBN."),
  issn: z
    .string()
    .optional()
    .describe('For an article: the journal\'s ISSN, e.g. "0738-9388", or print and online ISSNs.'),
  url: z.string().optional(),
});
export type Publication = z.infer<typeof Publication>;

/** A record in an outside database (NCBI Taxonomy, GBIF, Paleobiology Database, Open Tree, …). */
export const ExternalLink = z.object({
  source: z.enum(["ncbi", "gbif", "pbdb", "otl", "treebase", "ubio", "other"]),
  id: z.string().optional(),
  url: z.string().optional(),
});
export type ExternalLink = z.infer<typeof ExternalLink>;

/** The equivalent record in a taxonomic or nomenclatural database: a taxon, or a name. */
export const TaxonomicRecord = z.object({
  database: z.string().describe('The database, by its abbreviation, e.g. "GBIF".'),
  namespace: z
    .string()
    .describe('The kind of record, whose identifiers are unique in the database, e.g. "Species".'),
  id: z.string().describe('The record\'s identifier in that namespace, e.g. "2433451".'),
});
export type TaxonomicRecord = z.infer<typeof TaxonomicRecord>;

/** Records in taxonomic databases: at most one in each namespace. */
const taxonomicRecords = (description: string) =>
  z
    .array(TaxonomicRecord)
    .refine(
      (records) =>
        new Set(records.map((r) => `${r.database}\u0000${r.namespace}`)).size === records.length,
      { message: "At most one record in each namespace." },
    )
    .optional()
    .describe(description);

// ── Registration references and numbers ────────────────────────────────────────────────────

export const RegistrationRef = z
  .object({ id: z.string(), number: z.number().int().positive().optional() })
  .describe("Another registration, by number once it has one.");
export type RegistrationRef = z.infer<typeof RegistrationRef>;

export const RegistrationNumber = z
  .object({
    value: z.number().int().positive(),
    permanent: z
      .boolean()
      .describe(
        "Temporary until the work is published and the author confirms the definition matches the published one; the same number then becomes permanent (Art. 8.1).",
      ),
  })
  .describe("Numbers are never reused, even when a registration is withdrawn or rejected.");
export type RegistrationNumber = z.infer<typeof RegistrationNumber>;

// ── Specifiers ─────────────────────────────────────────────────────────────────────────────

/** Fields every specifier has: whether the clade includes or excludes it (Art. 11.2), and so on. */
const specifierBase = {
  role: z.enum(["internal", "external"]).describe("Apomorphies are always internal (Art. 11.2)."),
  extant: z
    .boolean()
    .optional()
    .describe("For crown-clade definitions, whether the specifier is extant (Arts. 9.9, 9.11)."),
  links: z
    .array(ExternalLink)
    .describe('Outside records it was matched to (App. A: "URL of taxonomic database").'),
};

/** A species (Arts. 11.3, 11.4; App. A). */
export const SpeciesSpecifier = z.object({
  kind: z.literal("species"),
  ...specifierBase,
  name: z.string().describe('The species name as cited, e.g. "_Agama agama_".'),
  authors: z
    .string()
    .describe(
      'The species name\'s author(s), e.g. "Linnaeus", "(Jacquin) A. de Candolle" (Art. 11.3).',
    ),
  year: z.string().describe("The species name's publication year (Art. 11.3)."),
  parenthetical: z
    .boolean()
    .optional()
    .describe(
      'Whether the authority is cited in parentheses, "(Linnaeus 1758)", because the name is not in its original combination (ICZN Art. 51.3). A botanical basionym author is part of `authors` instead: "(Jacquin) A. de Candolle".',
    ),
  code: RankBasedCode.optional().describe("Required (App. A); optional here so drafts parse."),
  taxonomicRecords: taxonomicRecords(
    'The species in taxonomic databases (App. A: "URL of taxonomic database").',
  ),
});

/** What a type specimen typifies (Art. 11.5; App. A). */
export const Typification = z.object({
  name: z.string().describe("The species name the specimen typifies."),
  authors: z.string().describe("Its author(s)."),
  year: z.string().describe("Its publication year."),
  parenthetical: z
    .boolean()
    .optional()
    .describe(
      'Whether the authority is cited in parentheses, "(Linnaeus 1758)", because the name is not in its original combination (ICZN Art. 51.3). A botanical basionym author is part of `authors` instead: "(Jacquin) A. de Candolle".',
    ),
  code: RankBasedCode.optional().describe("The code governing it. Required (App. A)."),
  typeKind: z.string().optional().describe("Holotype, lectotype, neotype, …"),
});

/**
 * A specimen: a type specimen, identified through the species name it typifies (Arts. 11.5,
 * 11.6), or another specimen, allowed only where Art. 11.7 permits and identified by where it is
 * kept and a description (Art. 11.8, App. A).
 */
export const SpecimenSpecifier = z.object({
  kind: z.literal("specimen"),
  ...specifierBase,
  typifies: Typification.optional().describe("For a type specimen."),
  repository: z
    .string()
    .optional()
    .describe("The institution or collection holding it. Required for a non-type (Art. 11.8)."),
  collectionData: z
    .string()
    .optional()
    .describe("Catalog number or other data to locate it. Required for a non-type (Art. 11.8)."),
  description: z.string().optional().describe("Required for a non-type (App. A)."),
});

/** An apomorphy (Arts. 9.7, 11.1; App. A: "description*"). */
export const ApomorphySpecifier = z.object({
  kind: z.literal("apomorphy"),
  ...specifierBase,
  name: z.string().optional().describe('A short name for the character, e.g. "Seeds".'),
  description: z.string(),
});

/** Species, specimens and apomorphies (Art. 11.1). */
export const Specifier = z.discriminatedUnion("kind", [
  SpeciesSpecifier,
  SpecimenSpecifier,
  ApomorphySpecifier,
]);
export type Specifier = z.infer<typeof Specifier>;
export type SpeciesSpecifier = z.infer<typeof SpeciesSpecifier>;
export type SpecimenSpecifier = z.infer<typeof SpecimenSpecifier>;
export type ApomorphySpecifier = z.infer<typeof ApomorphySpecifier>;

// ── Definitions ────────────────────────────────────────────────────────────────────────────

/**
 * Arts. 9.5–9.7 (general categories) and 9.9–9.10 (crown and total clades), and "directly
 * specified ancestor", used once in the existing records. "ad-hoc" covers any other kind of
 * definition, which Art. 9.4 allows ("include, but are not limited to").
 */
export const DefinitionType = z.enum([
  "minimum-clade",
  "maximum-clade",
  "apomorphy-based",
  "minimum-crown-clade",
  "maximum-crown-clade",
  "apomorphy-modified-crown-clade",
  "maximum-total-clade",
  "crown-based-total-clade",
  "directly-specified-ancestor",
  "ad-hoc",
]);
export type DefinitionType = z.infer<typeof DefinitionType>;

/** The clade category a definition type implies (Arts. 9.9, 9.10, 15.11). */
export const CLADE_CATEGORY: Record<DefinitionType, "crown" | "total" | "unspecified"> = {
  "minimum-clade": "unspecified",
  "maximum-clade": "unspecified",
  "apomorphy-based": "unspecified",
  "minimum-crown-clade": "crown",
  "maximum-crown-clade": "crown",
  "apomorphy-modified-crown-clade": "crown",
  "maximum-total-clade": "total",
  "crown-based-total-clade": "total",
  "directly-specified-ancestor": "unspecified",
  "ad-hoc": "unspecified",
};

/** A reference phylogeny cited by its publication, and the figure or tree in it. */
export const PublishedPhylogeny = z.object({
  kind: z.literal("publication"),
  publication: Publication,
  figure: z.string().optional().describe('The figure or tree, e.g. "Fig. 2".'),
});
export type PublishedPhylogeny = z.infer<typeof PublishedPhylogeny>;

/** A reference phylogeny at a URL. */
export const PhylogenyAtUrl = z.object({
  kind: z.literal("url"),
  url: z.string(),
});

/** A reference phylogeny deposited in a public repository, e.g. Dryad. */
export const DepositedPhylogeny = z.object({
  kind: z.literal("accession"),
  accession: z.string().describe("Its accession number in the repository."),
  repository: z.string().describe('The repository\'s name, e.g. "Dryad".'),
  repositoryUrl: z.string().describe("The repository's URL."),
});

/**
 * App. A: "Reference phylogeny (bibliographic reference, URL, or accession number in public
 * repository)*": one of the three.
 */
export const ReferencePhylogeny = z.discriminatedUnion("kind", [
  PublishedPhylogeny,
  PhylogenyAtUrl,
  DepositedPhylogeny,
]);
export type ReferencePhylogeny = z.infer<typeof ReferencePhylogeny>;

export const Definition = z.object({
  type: DefinitionType.describe('App. A: "Definition type" (Arts. 9.4–9.10).'),
  typeDescription: z
    .string()
    .optional()
    .describe("For an ad hoc definition: what kind of definition it is."),
  text: z.string().describe("The verbatim definition, in English or Latin (Art. 9.3)."),
  abbreviated: z
    .string()
    .optional()
    .describe('The standard abbreviated form, e.g. "min ∇ (A & B)" (Rec. 9.4A, Note 9.4.1).'),
  qualifyingClause: z
    .string()
    .optional()
    .describe("Required when part of the definition (App. A; Art. 11.12)."),
  specifiers: z.array(Specifier).describe("Empty for a crown-based total-clade definition."),
  crownClade: RegistrationRef.optional().describe(
    "For a crown-based total-clade definition: the crown clade's registered name (Arts. 10.4, 10.5).",
  ),
  referencePhylogenies: z
    .array(ReferencePhylogeny)
    .describe(
      "In order: the first is the primary reference phylogeny, which Rec. 9.13B asks for when several are cited.",
    ),
  apomorphyStatement: z
    .string()
    .optional()
    .describe(
      "Instead of a reference phylogeny: the distribution of supporting apomorphies (Art. 9.13).",
    ),
  extantMeaning: z
    .string()
    .optional()
    .describe(
      'For a crown-clade definition: what "extant" means, if specified (Arts. 9.11, 9.12).',
    ),
});
export type Definition = z.infer<typeof Definition>;

// ── Names ──────────────────────────────────────────────────────────────────────────────────

export const ConservationStatus = z.object({
  status: z.enum(["conserved", "suppressed"]),
  conditional: z
    .boolean()
    .optional()
    .describe("Suppression of a heterodefinitional synonym may be conditional (Art. 15.4)."),
  relativeTo: z
    .array(RegistrationRef)
    .describe("The names it is conserved against or suppressed in favour of (Art. 15.3)."),
  decision: Publication.describe("The CPN's published decision (Art. 22.7)."),
});
export type ConservationStatus = z.infer<typeof ConservationStatus>;

/** The name being converted (App. A, data particular to converted clade names; Art. 9.15). */
export const PreexistingName = z.object({
  spelling: z.string().describe("Usually the same as the converted name."),
  authors: z.array(PersonName).describe("Nominal authors (Art. 19.1)."),
  parenthetical: z
    .object({
      authors: z.array(PersonName),
      year: z.string().optional().describe("Where the citation gives one."),
    })
    .optional()
    .describe(
      'The author of the name it was based on, cited in parentheses before its own authors, as the botanical code cites a name at a new rank: "_Macrocarpium_ (Spach) Nakai 1909", "_Arctocrania_ (Endlicher 1839) Reichenbach 1841" (ICNafp Art. 49.1).',
    ),
  publication: Publication.describe("Its original publication, including year (App. A)."),
  code: z
    .union([RankBasedCode, z.literal("none")])
    .optional()
    .describe(
      'The code governing it, or "none" if no rank-based code does. Zoological names above the family group are governed by the ICZN, although it has few rules for them.',
    ),
  taxonomicRecords: taxonomicRecords(
    "The name, or the taxon it names, in taxonomic and nomenclatural databases. Only a preexisting name has them: a new clade name is in no database but RegNum.",
  ),
});
export type PreexistingName = z.infer<typeof PreexistingName>;

const nameBase = {
  spelling: z
    .string()
    .describe("One word, initial capital, Latin letters; hyphens only as Art. 17.1 allows."),
  conservation: ConservationStatus.optional().describe("App. A; Arts. 15.2–15.7, 22.7."),
};

export const CladeName = z.discriminatedUnion("type", [
  z
    .object({ type: z.literal("new"), ...nameBase })
    .describe('"new clade name" (Art. 9.2). Its nominal authors are its definitional authors.'),
  z
    .object({ type: z.literal("converted"), ...nameBase, preexisting: PreexistingName })
    .describe('"converted clade name" (Arts. 9.2, 9.15).'),
  z
    .object({
      type: z.literal("replacement"),
      ...nameBase,
      replaced: RegistrationRef.extend({ spelling: z.string(), publication: Publication }).describe(
        "The replaced name, its registration number and citation (App. A; Art. 13.7).",
      ),
      nominalAuthors: z.array(Author).describe("The replacement name's own authors (Art. 19.3)."),
    })
    .describe('"replacement name" (Arts. 13.5–13.7).'),
]);
export type CladeName = z.infer<typeof CladeName>;

// ── Annotations and files ──────────────────────────────────────────────────────────────────

/** An administrator's note (App. A), of the kinds the Code calls for. */
export const Annotation = z.object({
  kind: z.enum([
    "definition-corrected", // Notes 8.3.1, 8.4.1, 8.5.1
    "protologue-error", // Notes 8.3.1, 8.4.1
    "spelling-corrected", // Note 18.5.1
    "conservation", // Arts. 15.3, 22.7
    "other",
  ]),
  date: IsoDate,
  text: z.string(),
  source: Publication.optional().describe(
    "The published correction or decision it records (Arts. 8.4, 8.5, 22.7).",
  ),
  by: z.string().describe("The administrator who added it. PRIVATE."),
});
export type Annotation = z.infer<typeof Annotation>;

// ── Registrations ──────────────────────────────────────────────────────────────────────────

/**
 * The review workflow. `registered` and `published` registrations are public, a registered one
 * marked as not yet published (as the old site shows "submitted" names; Rec. 8B). The rest are
 * private.
 *
 * draft (the submitter's, private) → submitted (awaiting review; App. A) → returned (to the
 * submitter, with comments) or registered (temporary number; Art. 8.1) → published (permanent
 * number). Or: rejected; withdrawn at the submitter's request before publication (Art. 8.2).
 */
export const RegistrationStatus = z.enum([
  "draft",
  "submitted",
  "returned",
  "registered",
  "published",
  "rejected",
  "withdrawn",
]);
export type RegistrationStatus = z.infer<typeof RegistrationStatus>;

export const StatusEvent = z.object({
  at: z.iso.datetime(),
  from: RegistrationStatus.optional(),
  to: RegistrationStatus,
  by: z.string().describe("The account that made the change. PRIVATE."),
  comment: z.string().optional().describe("E.g. why a submission was returned."),
});
export type StatusEvent = z.infer<typeof StatusEvent>;

const registrationBase = {
  id: z.string().describe('Stable from the first draft: the old site\'s "RegNum UUID".'),
  number: RegistrationNumber.optional().describe(
    "Issued when the registration is accepted (Art. 8.1).",
  ),
  status: RegistrationStatus,
  history: z.array(StatusEvent).describe("Every change of status, oldest first."),
  definition: Definition,
  definitionalAuthors: z
    .array(Author)
    .describe(
      "Authors of the definition, in order; for a new name, also its nominal authors (Art. 19.1).",
    ),
  publication: Publication.optional().describe(
    "The publication establishing the name or emendation: the protologue (Art. 8.1).",
  ),
  authorComments: z.string().optional().describe('App. A: "Author\'s comments".'),
  annotations: z.array(Annotation).describe('App. A: "Administrator\'s annotations".'),
  registeredOn: IsoDate.optional().describe('App. A: "Date of registration".'),
  submitterId: z.string().describe("PRIVATE."),
};

/** Establishes a name: new, converted, or a replacement name (Arts. 9.1, 9.2, 13.6). */
export const NameRegistration = z.object({
  kind: z.literal("name"),
  ...registrationBase,
  name: CladeName,
});
export type NameRegistration = z.infer<typeof NameRegistration>;

/** A formal change to a registered name's definition, itself registered (Arts. 15.8, 15.9). */
export const EmendationRegistration = z.object({
  kind: z.literal("emendation"),
  ...registrationBase,
  emends: RegistrationRef.describe("The registration whose definition is emended."),
  emendationType: z
    .enum(["restricted", "unrestricted"])
    .describe("Restricted emendations need CPN approval (Arts. 15.8, 15.10, 15.11)."),
});
export type EmendationRegistration = z.infer<typeof EmendationRegistration>;

/**
 * One registration: what a registration number identifies. Spelling does not identify a
 * registration: homonyms are separate registrations (Arts. 13.4, 14.3).
 */
export const Registration = z.discriminatedUnion("kind", [
  NameRegistration,
  EmendationRegistration,
]);
export type Registration = z.infer<typeof Registration>;
