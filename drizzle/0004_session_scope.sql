CREATE TYPE "public"."session_scope" AS ENUM('app', 'admin');--> statement-breakpoint
ALTER TABLE "sessions" ADD COLUMN "scope" "session_scope" DEFAULT 'app' NOT NULL;