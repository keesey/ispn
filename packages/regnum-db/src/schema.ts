import {
  Annotation,
  DefinitionType,
  ExternalLink,
  PersonName,
  PreexistingName,
  Publication,
  RankBasedCode,
  RegistrationStatus,
} from "@ispn/regnum-schema";
import { sql } from "drizzle-orm";
import {
  boolean,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import type { z } from "zod";

/**
 * RegNum's tables, from the data model in @ispn/regnum-schema (see docs/regnum-schema.md).
 * Enums take their values from the model's Zod enums, so the two cannot drift apart.
 *
 * Lists of names as printed (a publication's authors and editors) are JSON on the row that has
 * them; they are not people the registry tracks. A registration's own authors, with their private
 * contact details, have a table.
 */

/** A Zod enum's values, as the non-empty tuple pgEnum wants. */
const values = <T extends string>(e: { options: T[] }) => e.options as [T, ...T[]];

export const registrationKind = pgEnum("registration_kind", ["name", "emendation"]);
export const registrationStatus = pgEnum("registration_status", values(RegistrationStatus));
export const emendationType = pgEnum("emendation_type", ["restricted", "unrestricted"]);
export const nameType = pgEnum("name_type", ["new", "converted", "replacement"]);
export const rankBasedCode = pgEnum("rank_based_code", values(RankBasedCode));
export const definitionType = pgEnum("definition_type", values(DefinitionType));
export const specifierKind = pgEnum("specifier_kind", ["species", "specimen", "apomorphy"]);
export const specifierRole = pgEnum("specifier_role", ["internal", "external"]);
export const publicationType = pgEnum("publication_type", values(Publication.shape.type));
export const annotationKind = pgEnum("annotation_kind", values(Annotation.shape.kind));
export const conservationStatus = pgEnum("conservation_status", ["conserved", "suppressed"]);
export const authorRole = pgEnum("author_role", ["definitional", "nominal"]);
export const referencePhylogenyKind = pgEnum("reference_phylogeny_kind", [
  "publication",
  "url",
  "accession",
]);

const created = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const updated = () => timestamp("updated_at", { withTimezone: true }).notNull().defaultNow();

/** A bibliographic reference (Art. 9.16). */
export const publications = pgTable("publications", {
  id: uuid("id").primaryKey().defaultRandom(),
  type: publicationType("type").notNull(),
  authors: jsonb("authors").$type<z.infer<typeof PersonName>[]>().notNull().default([]),
  /** "2020-04-29", "2020-04" or "2020" (Art. 5). */
  date: text("date"),
  yearSuffix: text("year_suffix"),
  title: text("title").notNull(),
  journal: text("journal"),
  volume: text("volume"),
  issue: text("issue"),
  bookTitle: text("book_title"),
  editors: jsonb("editors").$type<z.infer<typeof PersonName>[]>(),
  seriesEditors: jsonb("series_editors").$type<z.infer<typeof PersonName>[]>(),
  edition: text("edition"),
  publisher: text("publisher"),
  place: text("place"),
  pages: text("pages"),
  doi: text("doi"),
  isbn: text("isbn"),
  issn: text("issn"),
  url: text("url"),
});

/** An outside taxonomic or nomenclatural database (GBIF, NCBI Taxonomy, …). */
export const taxonomicDatabases = pgTable("taxonomic_databases", {
  id: uuid("id").primaryKey().defaultRandom(),
  /** "Global Biodiversity Information Facility". */
  name: text("name").notNull().unique(),
  /** "GBIF". */
  abbreviation: text("abbreviation").notNull().unique(),
  /** "https://www.gbif.org/". */
  url: text("url").notNull().unique(),
});

/** A kind of record in a taxonomic database, whose identifiers are unique within it ("Species"). */
export const taxonomicNamespaces = pgTable(
  "taxonomic_namespaces",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    databaseId: uuid("database_id")
      .notNull()
      .references(() => taxonomicDatabases.id),
    name: text("name").notNull(),
    /** A record's URL, with "%s" for its identifier: "https://www.gbif.org/species/%s". */
    resolver: text("resolver"),
  },
  (t) => [uniqueIndex("taxonomic_namespaces_name").on(t.databaseId, t.name)],
);

/** What a registration number identifies: a name, or an emendation of one (Art. 15.9). */
export const registrations = pgTable(
  "registrations",
  {
    /** Stable from the first draft; the old site's "RegNum UUID". */
    id: uuid("id").primaryKey().defaultRandom(),
    kind: registrationKind("kind").notNull(),
    /** Temporary until publication, then permanent (Art. 8.1). Never reused. */
    number: integer("number"),
    numberPermanent: boolean("number_permanent").notNull().default(false),
    status: registrationStatus("status").notNull().default("draft"),
    /** The protologue (Art. 8.1). */
    publicationId: uuid("publication_id").references(() => publications.id),
    authorComments: text("author_comments"),
    registeredOn: text("registered_on"),
    /** The account that created it. PRIVATE. */
    submitterId: text("submitter_id").notNull(),
    // Emendations (Arts. 15.8–15.14)
    emendsId: uuid("emends_id"),
    emendationType: emendationType("emendation_type"),
    createdAt: created(),
    updatedAt: updated(),
  },
  (t) => [
    uniqueIndex("registrations_number").on(t.number),
    index("registrations_status").on(t.status),
  ],
);

/** The name a name registration establishes (Arts. 9.1, 9.2, 13.6). */
export const names = pgTable(
  "names",
  {
    registrationId: uuid("registration_id")
      .primaryKey()
      .references(() => registrations.id, { onDelete: "cascade" }),
    spelling: text("spelling").notNull(),
    type: nameType("type").notNull(),
    // Converted names (Art. 9.15)
    preexistingSpelling: text("preexisting_spelling"),
    preexistingAuthors: jsonb("preexisting_authors").$type<z.infer<typeof PersonName>[]>(),
    /** The parenthetical author, "(Spach)" in "Macrocarpium (Spach) Nakai" (ICNafp Art. 49.1). */
    preexistingParenthetical: jsonb("preexisting_parenthetical").$type<
      NonNullable<PreexistingName["parenthetical"]>
    >(),
    preexistingPublicationId: uuid("preexisting_publication_id").references(() => publications.id),
    /** A rank-based code, or "none" for names no code governs. */
    preexistingCode: text("preexisting_code"),
    // Replacement names (Art. 13.7)
    replacedId: uuid("replaced_id"),
    replacedNumber: integer("replaced_number"),
    replacedSpelling: text("replaced_spelling"),
    replacedPublicationId: uuid("replaced_publication_id").references(() => publications.id),
  },
  (t) => [index("names_spelling").on(sql`lower(${t.spelling})`)],
);

/** Conservation or suppression by the CPN (Arts. 15.2–15.7, 22.7). */
export const conservation = pgTable("conservation", {
  registrationId: uuid("registration_id")
    .primaryKey()
    .references(() => registrations.id, { onDelete: "cascade" }),
  status: conservationStatus("status").notNull(),
  conditional: boolean("conditional"),
  decisionId: uuid("decision_id")
    .notNull()
    .references(() => publications.id),
});

/** The names a name is conserved against or suppressed in favour of (Art. 15.3). */
export const conservationRelative = pgTable(
  "conservation_relative",
  {
    registrationId: uuid("registration_id")
      .notNull()
      .references(() => registrations.id, { onDelete: "cascade" }),
    otherId: uuid("other_id")
      .notNull()
      .references(() => registrations.id),
  },
  (t) => [primaryKey({ columns: [t.registrationId, t.otherId] })],
);

/** A registration's definition (Arts. 9.3–9.13). */
export const definitions = pgTable("definitions", {
  registrationId: uuid("registration_id")
    .primaryKey()
    .references(() => registrations.id, { onDelete: "cascade" }),
  type: definitionType("type").notNull(),
  typeDescription: text("type_description"),
  text: text("text").notNull(),
  abbreviated: text("abbreviated"),
  qualifyingClause: text("qualifying_clause"),
  /** For a crown-based total-clade definition (Arts. 10.4, 10.5). */
  crownCladeId: uuid("crown_clade_id"),
  crownCladeNumber: integer("crown_clade_number"),
  apomorphyStatement: text("apomorphy_statement"),
  extantMeaning: text("extant_meaning"),
});

/** Species, specimens and apomorphies (Art. 11), in order; columns by kind. */
export const specifiers = pgTable(
  "specifiers",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    registrationId: uuid("registration_id")
      .notNull()
      .references(() => registrations.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    kind: specifierKind("kind").notNull(),
    role: specifierRole("role").notNull(),
    extant: boolean("extant"),
    links: jsonb("links").$type<z.infer<typeof ExternalLink>[]>().notNull().default([]),
    // Species (Art. 11.3)
    speciesName: text("species_name"),
    speciesAuthors: text("species_authors"),
    speciesYear: text("species_year"),
    speciesCode: rankBasedCode("species_code"),
    /** The authority in parentheses: not the original combination. */
    speciesParenthetical: boolean("species_parenthetical"),
    // Type specimens (Art. 11.5)
    typifiedName: text("typified_name"),
    typifiedAuthors: text("typified_authors"),
    typifiedYear: text("typified_year"),
    typifiedCode: rankBasedCode("typified_code"),
    typifiedParenthetical: boolean("typified_parenthetical"),
    typeKind: text("type_kind"),
    // Other specimens (Arts. 11.7, 11.8)
    repository: text("repository"),
    collectionData: text("collection_data"),
    // Specimens and apomorphies
    description: text("description"),
    // Apomorphies (Arts. 9.7, 11.1)
    apomorphyName: text("apomorphy_name"),
  },
  (t) => [uniqueIndex("specifiers_position").on(t.registrationId, t.position)],
);

/** A converted name's preexisting name in taxonomic databases: at most one record in each namespace. */
export const nameTaxonomicRecords = pgTable(
  "name_taxonomic_records",
  {
    registrationId: uuid("registration_id")
      .notNull()
      .references(() => names.registrationId, { onDelete: "cascade" }),
    namespaceId: uuid("namespace_id")
      .notNull()
      .references(() => taxonomicNamespaces.id),
    /** The record's identifier in the namespace. */
    externalId: text("external_id").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.registrationId, t.namespaceId] }),
    index("name_taxonomic_records_record").on(t.namespaceId, t.externalId),
  ],
);

/** A species specifier's records in taxonomic databases: at most one in each namespace. */
export const specifierTaxonomicRecords = pgTable(
  "specifier_taxonomic_records",
  {
    specifierId: uuid("specifier_id")
      .notNull()
      .references(() => specifiers.id, { onDelete: "cascade" }),
    namespaceId: uuid("namespace_id")
      .notNull()
      .references(() => taxonomicNamespaces.id),
    /** The record's identifier in the namespace. */
    externalId: text("external_id").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.specifierId, t.namespaceId] }),
    index("specifier_taxonomic_records_record").on(t.namespaceId, t.externalId),
  ],
);

/**
 * Reference phylogenies, in order: the first is the primary one (Art. 9.13, Rec. 9.13B). Each is
 * a publication (and figure), a URL, or an accession number in a repository (App. A).
 */
export const referencePhylogenies = pgTable(
  "reference_phylogenies",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    registrationId: uuid("registration_id")
      .notNull()
      .references(() => registrations.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    kind: referencePhylogenyKind("kind").notNull().default("publication"),
    publicationId: uuid("publication_id").references(() => publications.id),
    figure: text("figure"),
    url: text("url"),
    accession: text("accession"),
    repository: text("repository"),
    repositoryUrl: text("repository_url"),
  },
  (t) => [uniqueIndex("reference_phylogenies_position").on(t.registrationId, t.position)],
);

/**
 * A registration's authors, in order, with contact details (App. A): definitional authors, and a
 * replacement name's own nominal authors (Art. 19.3). Contact details are PRIVATE.
 */
export const registrationAuthors = pgTable(
  "registration_authors",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    registrationId: uuid("registration_id")
      .notNull()
      .references(() => registrations.id, { onDelete: "cascade" }),
    role: authorRole("role").notNull().default("definitional"),
    position: integer("position").notNull(),
    family: text("family").notNull(),
    given: text("given"),
    suffix: text("suffix"),
    orcid: text("orcid"),
    email: text("email").notNull().default(""),
    mailingAddress: text("mailing_address"),
    phone: text("phone"),
    fax: text("fax"),
    homepage: text("homepage"),
  },
  (t) => [uniqueIndex("registration_authors_position").on(t.registrationId, t.role, t.position)],
);

/** Every change of status, with the reviewer's comment (the review workflow). */
export const statusEvents = pgTable(
  "status_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    registrationId: uuid("registration_id")
      .notNull()
      .references(() => registrations.id, { onDelete: "cascade" }),
    at: timestamp("at", { withTimezone: true }).notNull(),
    from: registrationStatus("from"),
    to: registrationStatus("to").notNull(),
    /** PRIVATE. */
    by: text("by").notNull(),
    comment: text("comment"),
  },
  (t) => [index("status_events_registration").on(t.registrationId, t.at)],
);

/** Administrators' notes (App. A; Notes 8.3.1–8.5.1, 18.5.1; Arts. 15.3, 22.7). */
export const annotations = pgTable("annotations", {
  id: uuid("id").primaryKey().defaultRandom(),
  registrationId: uuid("registration_id")
    .notNull()
    .references(() => registrations.id, { onDelete: "cascade" }),
  kind: annotationKind("kind").notNull(),
  date: text("date").notNull(),
  text: text("text").notNull(),
  sourceId: uuid("source_id").references(() => publications.id),
  /** PRIVATE. */
  by: text("by").notNull(),
  createdAt: created(),
});

// ── Old RegNum accounts ────────────────────────────────────────────────────────────────────

export const legacyClaimMethod = pgEnum("legacy_claim_method", ["email", "orcid", "admin"]);

/**
 * Accounts in the old RegNum, which owned its submissions (`legacy-user:<id>` as their
 * submitter). Someone signed in with ORCID claims one by proving the email address on file
 * (by a link sent there, or because their ORCID record lists it, verified), or an administrator
 * links it; the account's submissions are then theirs (legacy.ts). Not
 * referenced by registrations, so re-importing them leaves claims in place. PRIVATE: none of it
 * is public, and passwords were never carried over.
 */
export const legacyAccounts = pgTable(
  "legacy_accounts",
  {
    /** The old database's user id. */
    id: integer("id").primaryKey(),
    /** Lowercased. Null for a submitter the old database had no account for. */
    email: text("email"),
    given: text("given"),
    family: text("family"),
    institution: text("institution"),
    lastSignInAt: timestamp("last_sign_in_at", { withTimezone: true }),
    /** The signed-in person it belongs to now: "orcid:<iD>". */
    claimedBy: text("claimed_by"),
    claimedAt: timestamp("claimed_at", { withTimezone: true }),
    claimMethod: legacyClaimMethod("claim_method"),
    /** For a link an administrator made: who. */
    linkedBy: text("linked_by"),
  },
  (t) => [
    uniqueIndex("legacy_accounts_email").on(t.email),
    index("legacy_accounts_claimed_by").on(t.claimedBy),
  ],
);

/**
 * One-time links for claiming an old account by email: the link goes to the address on file, and
 * only the person who asked for it, signed in, can use it. Only the token's hash is kept.
 */
export const legacyClaimTokens = pgTable(
  "legacy_claim_tokens",
  {
    /** SHA-256 of the token, hex. */
    tokenHash: text("token_hash").primaryKey(),
    accountId: integer("account_id")
      .notNull()
      .references(() => legacyAccounts.id, { onDelete: "cascade" }),
    /** Who asked: "orcid:<iD>". */
    requestedBy: text("requested_by").notNull(),
    createdAt: created(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    usedAt: timestamp("used_at", { withTimezone: true }),
  },
  (t) => [index("legacy_claim_tokens_requested_by").on(t.requestedBy, t.createdAt)],
);
