ALTER TABLE "contracts" ADD COLUMN "portal_token" text;--> statement-breakpoint
ALTER TABLE "contracts" ADD CONSTRAINT "contracts_portalToken_unique" UNIQUE("portal_token");