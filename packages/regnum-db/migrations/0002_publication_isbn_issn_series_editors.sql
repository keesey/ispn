ALTER TABLE "publications" ADD COLUMN "series_editors" jsonb;--> statement-breakpoint
ALTER TABLE "publications" ADD COLUMN "isbn" text;--> statement-breakpoint
ALTER TABLE "publications" ADD COLUMN "issn" text;