ALTER TABLE "users" ADD COLUMN "terms_version" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "terms_accepted_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "renters" ADD COLUMN "id_consent_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "renters" ADD COLUMN "id_consent_by" uuid;--> statement-breakpoint
ALTER TABLE "renters" ADD CONSTRAINT "renters_id_consent_by_users_id_fk" FOREIGN KEY ("id_consent_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;