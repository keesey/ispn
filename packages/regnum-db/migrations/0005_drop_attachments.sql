DROP TABLE "attachments" CASCADE;--> statement-breakpoint
ALTER TABLE "specifiers" DROP CONSTRAINT "specifiers_published_image_id_publications_id_fk";
--> statement-breakpoint
ALTER TABLE "specifiers" DROP COLUMN "published_image_id";--> statement-breakpoint
ALTER TABLE "specifiers" DROP COLUMN "image_attachment_id";--> statement-breakpoint
DROP TYPE "public"."attachment_purpose";