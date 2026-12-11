CREATE TYPE "public"."reference_phylogeny_kind" AS ENUM('publication', 'url', 'accession');--> statement-breakpoint
ALTER TABLE "registrations" DROP CONSTRAINT "registrations_cpn_decision_id_publications_id_fk";
--> statement-breakpoint
ALTER TABLE "reference_phylogenies" ALTER COLUMN "accession" SET DATA TYPE text;--> statement-breakpoint
ALTER TABLE "reference_phylogenies" ADD COLUMN "kind" "reference_phylogeny_kind" DEFAULT 'publication' NOT NULL;--> statement-breakpoint
ALTER TABLE "reference_phylogenies" ADD COLUMN "repository" text;--> statement-breakpoint
ALTER TABLE "reference_phylogenies" ADD COLUMN "repository_url" text;--> statement-breakpoint
ALTER TABLE "registrations" DROP COLUMN "cpn_decision_id";--> statement-breakpoint
ALTER TABLE "registrations" DROP COLUMN "contact_evidence";--> statement-breakpoint
ALTER TABLE "specifiers" DROP COLUMN "justification";--> statement-breakpoint
ALTER TABLE "specifiers" DROP COLUMN "required_aspects";