CREATE TABLE "name_taxonomic_records" (
	"registration_id" uuid NOT NULL,
	"namespace_id" uuid NOT NULL,
	"external_id" text NOT NULL,
	CONSTRAINT "name_taxonomic_records_registration_id_namespace_id_pk" PRIMARY KEY("registration_id","namespace_id")
);
--> statement-breakpoint
CREATE TABLE "specifier_taxonomic_records" (
	"specifier_id" uuid NOT NULL,
	"namespace_id" uuid NOT NULL,
	"external_id" text NOT NULL,
	CONSTRAINT "specifier_taxonomic_records_specifier_id_namespace_id_pk" PRIMARY KEY("specifier_id","namespace_id")
);
--> statement-breakpoint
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
ALTER TABLE "name_taxonomic_records" ADD CONSTRAINT "name_taxonomic_records_registration_id_names_registration_id_fk" FOREIGN KEY ("registration_id") REFERENCES "public"."names"("registration_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "name_taxonomic_records" ADD CONSTRAINT "name_taxonomic_records_namespace_id_taxonomic_namespaces_id_fk" FOREIGN KEY ("namespace_id") REFERENCES "public"."taxonomic_namespaces"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "specifier_taxonomic_records" ADD CONSTRAINT "specifier_taxonomic_records_specifier_id_specifiers_id_fk" FOREIGN KEY ("specifier_id") REFERENCES "public"."specifiers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "specifier_taxonomic_records" ADD CONSTRAINT "specifier_taxonomic_records_namespace_id_taxonomic_namespaces_id_fk" FOREIGN KEY ("namespace_id") REFERENCES "public"."taxonomic_namespaces"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "taxonomic_namespaces" ADD CONSTRAINT "taxonomic_namespaces_database_id_taxonomic_databases_id_fk" FOREIGN KEY ("database_id") REFERENCES "public"."taxonomic_databases"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "name_taxonomic_records_record" ON "name_taxonomic_records" USING btree ("namespace_id","external_id");--> statement-breakpoint
CREATE INDEX "specifier_taxonomic_records_record" ON "specifier_taxonomic_records" USING btree ("namespace_id","external_id");--> statement-breakpoint
CREATE UNIQUE INDEX "taxonomic_namespaces_name" ON "taxonomic_namespaces" USING btree ("database_id","name");