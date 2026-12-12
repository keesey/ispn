CREATE TABLE "taxonomic_databases" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"abbreviation" text NOT NULL,
	"url" text NOT NULL,
	CONSTRAINT "taxonomic_databases_name_unique" UNIQUE("name"),
	CONSTRAINT "taxonomic_databases_abbreviation_unique" UNIQUE("abbreviation"),
	CONSTRAINT "taxonomic_databases_url_unique" UNIQUE("url")
);
--> statement-breakpoint
CREATE TABLE "taxonomic_namespaces" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"database_id" uuid NOT NULL,
	"name" text NOT NULL,
	"resolver" text
);
--> statement-breakpoint
ALTER TABLE "names" ADD COLUMN "external_namespace_id" uuid;--> statement-breakpoint
ALTER TABLE "names" ADD COLUMN "external_id" text;--> statement-breakpoint
ALTER TABLE "specifiers" ADD COLUMN "external_namespace_id" uuid;--> statement-breakpoint
ALTER TABLE "specifiers" ADD COLUMN "external_id" text;--> statement-breakpoint
ALTER TABLE "taxonomic_namespaces" ADD CONSTRAINT "taxonomic_namespaces_database_id_taxonomic_databases_id_fk" FOREIGN KEY ("database_id") REFERENCES "public"."taxonomic_databases"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "taxonomic_namespaces_name" ON "taxonomic_namespaces" USING btree ("database_id","name");--> statement-breakpoint
ALTER TABLE "names" ADD CONSTRAINT "names_external_namespace_id_taxonomic_namespaces_id_fk" FOREIGN KEY ("external_namespace_id") REFERENCES "public"."taxonomic_namespaces"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "specifiers" ADD CONSTRAINT "specifiers_external_namespace_id_taxonomic_namespaces_id_fk" FOREIGN KEY ("external_namespace_id") REFERENCES "public"."taxonomic_namespaces"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "names_external_record" ON "names" USING btree ("external_namespace_id","external_id");--> statement-breakpoint
CREATE INDEX "specifiers_external_record" ON "specifiers" USING btree ("external_namespace_id","external_id");--> statement-breakpoint
ALTER TABLE "names" ADD CONSTRAINT "names_external_record_complete" CHECK (("names"."external_namespace_id" IS NULL) = ("names"."external_id" IS NULL));--> statement-breakpoint
ALTER TABLE "specifiers" ADD CONSTRAINT "specifiers_external_record_complete" CHECK (("specifiers"."external_namespace_id" IS NULL) = ("specifiers"."external_id" IS NULL));--> statement-breakpoint
ALTER TABLE "specifiers" ADD CONSTRAINT "specifiers_external_record_species" CHECK ("specifiers"."external_namespace_id" IS NULL OR "specifiers"."kind" = 'species');