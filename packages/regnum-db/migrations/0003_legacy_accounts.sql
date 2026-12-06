CREATE TYPE "public"."legacy_claim_method" AS ENUM('email', 'admin');--> statement-breakpoint
CREATE TABLE "legacy_accounts" (
	"id" integer PRIMARY KEY NOT NULL,
	"email" text,
	"given" text,
	"family" text,
	"institution" text,
	"last_sign_in_at" timestamp with time zone,
	"claimed_by" text,
	"claimed_at" timestamp with time zone,
	"claim_method" "legacy_claim_method",
	"linked_by" text
);
--> statement-breakpoint
CREATE TABLE "legacy_claim_tokens" (
	"token_hash" text PRIMARY KEY NOT NULL,
	"account_id" integer NOT NULL,
	"requested_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"used_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "legacy_claim_tokens" ADD CONSTRAINT "legacy_claim_tokens_account_id_legacy_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."legacy_accounts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "legacy_accounts_email" ON "legacy_accounts" USING btree ("email");--> statement-breakpoint
CREATE INDEX "legacy_accounts_claimed_by" ON "legacy_accounts" USING btree ("claimed_by");--> statement-breakpoint
CREATE INDEX "legacy_claim_tokens_requested_by" ON "legacy_claim_tokens" USING btree ("requested_by","created_at");