CREATE TYPE "public"."annotation_kind" AS ENUM('definition-corrected', 'protologue-error', 'spelling-corrected', 'conservation', 'other');--> statement-breakpoint
CREATE TYPE "public"."attachment_purpose" AS ENUM('specimen-image', 'apomorphy-image', 'publication-copy');--> statement-breakpoint
CREATE TYPE "public"."author_role" AS ENUM('definitional', 'nominal');--> statement-breakpoint
CREATE TYPE "public"."conservation_status" AS ENUM('conserved', 'suppressed');--> statement-breakpoint
CREATE TYPE "public"."definition_type" AS ENUM('minimum-clade', 'maximum-clade', 'apomorphy-based', 'minimum-crown-clade', 'maximum-crown-clade', 'apomorphy-modified-crown-clade', 'maximum-total-clade', 'crown-based-total-clade', 'directly-specified-ancestor', 'ad-hoc');--> statement-breakpoint
CREATE TYPE "public"."emendation_type" AS ENUM('restricted', 'unrestricted');--> statement-breakpoint
CREATE TYPE "public"."name_type" AS ENUM('new', 'converted', 'replacement');--> statement-breakpoint
CREATE TYPE "public"."publication_type" AS ENUM('article', 'chapter', 'book', 'thesis', 'decision', 'other');--> statement-breakpoint
CREATE TYPE "public"."rank_based_code" AS ENUM('ICZN', 'ICNafp', 'ICNP', 'ICVCN', 'ICNCP');--> statement-breakpoint
CREATE TYPE "public"."registration_kind" AS ENUM('name', 'emendation');--> statement-breakpoint
CREATE TYPE "public"."registration_status" AS ENUM('draft', 'submitted', 'returned', 'registered', 'published', 'rejected', 'withdrawn');--> statement-breakpoint
CREATE TYPE "public"."specifier_kind" AS ENUM('species', 'specimen', 'apomorphy');--> statement-breakpoint
CREATE TYPE "public"."specifier_role" AS ENUM('internal', 'external');--> statement-breakpoint
CREATE TABLE "annotations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"registration_id" uuid NOT NULL,
	"kind" "annotation_kind" NOT NULL,
	"date" text NOT NULL,
	"text" text NOT NULL,
	"source_id" uuid,
	"by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "attachments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"registration_id" uuid NOT NULL,
	"purpose" "attachment_purpose" NOT NULL,
	"filename" text NOT NULL,
	"content_type" text NOT NULL,
	"storage_key" text NOT NULL,
	"share_authorized" boolean,
	"public" boolean NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "conservation" (
	"registration_id" uuid PRIMARY KEY NOT NULL,
	"status" "conservation_status" NOT NULL,
	"conditional" boolean,
	"decision_id" uuid NOT NULL
);
--> statement-breakpoint
CREATE TABLE "conservation_relative" (
	"registration_id" uuid NOT NULL,
	"other_id" uuid NOT NULL,
	CONSTRAINT "conservation_relative_registration_id_other_id_pk" PRIMARY KEY("registration_id","other_id")
);
--> statement-breakpoint
CREATE TABLE "definitions" (
	"registration_id" uuid PRIMARY KEY NOT NULL,
	"type" "definition_type" NOT NULL,
	"type_description" text,
	"text" text NOT NULL,
	"abbreviated" text,
	"qualifying_clause" text,
	"crown_clade_id" uuid,
	"crown_clade_number" integer,
	"apomorphy_statement" text,
	"extant_meaning" text
);
--> statement-breakpoint
CREATE TABLE "names" (
	"registration_id" uuid PRIMARY KEY NOT NULL,
	"spelling" text NOT NULL,
	"type" "name_type" NOT NULL,
	"preexisting_spelling" text,
	"preexisting_authors" jsonb,
	"preexisting_publication_id" uuid,
	"preexisting_code" text,
	"preexisting_links" jsonb,
	"replaced_id" uuid,
	"replaced_number" integer,
	"replaced_spelling" text,
	"replaced_publication_id" uuid
);
--> statement-breakpoint
CREATE TABLE "publications" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"type" "publication_type" NOT NULL,
	"authors" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"date" text,
	"year_suffix" text,
	"title" text NOT NULL,
	"journal" text,
	"volume" text,
	"issue" text,
	"book_title" text,
	"editors" jsonb,
	"edition" text,
	"publisher" text,
	"place" text,
	"pages" text,
	"figure" text,
	"doi" text,
	"url" text
);
--> statement-breakpoint
CREATE TABLE "reference_phylogenies" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"registration_id" uuid NOT NULL,
	"position" integer NOT NULL,
	"publication_id" uuid,
	"figure" text,
	"url" text,
	"accession" jsonb,
	"specifier_note" text
);
--> statement-breakpoint
CREATE TABLE "registration_authors" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"registration_id" uuid NOT NULL,
	"role" "author_role" DEFAULT 'definitional' NOT NULL,
	"position" integer NOT NULL,
	"family" text NOT NULL,
	"given" text,
	"suffix" text,
	"account_id" text,
	"orcid" text,
	"email" text DEFAULT '' NOT NULL,
	"mailing_address" text,
	"phone" text,
	"fax" text,
	"homepage" text
);
--> statement-breakpoint
CREATE TABLE "registrations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"kind" "registration_kind" NOT NULL,
	"number" integer,
	"number_permanent" boolean DEFAULT false NOT NULL,
	"status" "registration_status" DEFAULT 'draft' NOT NULL,
	"publication_id" uuid,
	"author_comments" text,
	"registered_on" text,
	"submitter_id" text NOT NULL,
	"emends_id" uuid,
	"emendation_type" "emendation_type",
	"cpn_decision_id" uuid,
	"contact_evidence" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "specifiers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"registration_id" uuid NOT NULL,
	"position" integer NOT NULL,
	"kind" "specifier_kind" NOT NULL,
	"role" "specifier_role" NOT NULL,
	"extant" boolean,
	"links" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"species_name" text,
	"species_authors" text,
	"species_year" text,
	"species_code" "rank_based_code",
	"typified_name" text,
	"typified_authors" text,
	"typified_year" text,
	"typified_code" "rank_based_code",
	"type_kind" text,
	"repository" text,
	"collection_data" text,
	"published_image_id" uuid,
	"justification" text,
	"description" text,
	"image_attachment_id" uuid,
	"apomorphy_name" text,
	"required_aspects" text
);
--> statement-breakpoint
CREATE TABLE "status_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"registration_id" uuid NOT NULL,
	"at" timestamp with time zone NOT NULL,
	"from" "registration_status",
	"to" "registration_status" NOT NULL,
	"by" text NOT NULL,
	"comment" text
);
--> statement-breakpoint
ALTER TABLE "annotations" ADD CONSTRAINT "annotations_registration_id_registrations_id_fk" FOREIGN KEY ("registration_id") REFERENCES "public"."registrations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "annotations" ADD CONSTRAINT "annotations_source_id_publications_id_fk" FOREIGN KEY ("source_id") REFERENCES "public"."publications"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attachments" ADD CONSTRAINT "attachments_registration_id_registrations_id_fk" FOREIGN KEY ("registration_id") REFERENCES "public"."registrations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "conservation" ADD CONSTRAINT "conservation_registration_id_registrations_id_fk" FOREIGN KEY ("registration_id") REFERENCES "public"."registrations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "conservation" ADD CONSTRAINT "conservation_decision_id_publications_id_fk" FOREIGN KEY ("decision_id") REFERENCES "public"."publications"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "conservation_relative" ADD CONSTRAINT "conservation_relative_registration_id_registrations_id_fk" FOREIGN KEY ("registration_id") REFERENCES "public"."registrations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "conservation_relative" ADD CONSTRAINT "conservation_relative_other_id_registrations_id_fk" FOREIGN KEY ("other_id") REFERENCES "public"."registrations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "definitions" ADD CONSTRAINT "definitions_registration_id_registrations_id_fk" FOREIGN KEY ("registration_id") REFERENCES "public"."registrations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "names" ADD CONSTRAINT "names_registration_id_registrations_id_fk" FOREIGN KEY ("registration_id") REFERENCES "public"."registrations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "names" ADD CONSTRAINT "names_preexisting_publication_id_publications_id_fk" FOREIGN KEY ("preexisting_publication_id") REFERENCES "public"."publications"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "names" ADD CONSTRAINT "names_replaced_publication_id_publications_id_fk" FOREIGN KEY ("replaced_publication_id") REFERENCES "public"."publications"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reference_phylogenies" ADD CONSTRAINT "reference_phylogenies_registration_id_registrations_id_fk" FOREIGN KEY ("registration_id") REFERENCES "public"."registrations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reference_phylogenies" ADD CONSTRAINT "reference_phylogenies_publication_id_publications_id_fk" FOREIGN KEY ("publication_id") REFERENCES "public"."publications"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "registration_authors" ADD CONSTRAINT "registration_authors_registration_id_registrations_id_fk" FOREIGN KEY ("registration_id") REFERENCES "public"."registrations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "registrations" ADD CONSTRAINT "registrations_publication_id_publications_id_fk" FOREIGN KEY ("publication_id") REFERENCES "public"."publications"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "registrations" ADD CONSTRAINT "registrations_cpn_decision_id_publications_id_fk" FOREIGN KEY ("cpn_decision_id") REFERENCES "public"."publications"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "specifiers" ADD CONSTRAINT "specifiers_registration_id_registrations_id_fk" FOREIGN KEY ("registration_id") REFERENCES "public"."registrations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "specifiers" ADD CONSTRAINT "specifiers_published_image_id_publications_id_fk" FOREIGN KEY ("published_image_id") REFERENCES "public"."publications"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "status_events" ADD CONSTRAINT "status_events_registration_id_registrations_id_fk" FOREIGN KEY ("registration_id") REFERENCES "public"."registrations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "names_spelling" ON "names" USING btree (lower("spelling"));--> statement-breakpoint
CREATE UNIQUE INDEX "reference_phylogenies_position" ON "reference_phylogenies" USING btree ("registration_id","position");--> statement-breakpoint
CREATE UNIQUE INDEX "registration_authors_position" ON "registration_authors" USING btree ("registration_id","role","position");--> statement-breakpoint
CREATE UNIQUE INDEX "registrations_number" ON "registrations" USING btree ("number");--> statement-breakpoint
CREATE INDEX "registrations_status" ON "registrations" USING btree ("status");--> statement-breakpoint
CREATE UNIQUE INDEX "specifiers_position" ON "specifiers" USING btree ("registration_id","position");--> statement-breakpoint
CREATE INDEX "status_events_registration" ON "status_events" USING btree ("registration_id","at");