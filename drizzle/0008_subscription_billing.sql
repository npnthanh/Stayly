CREATE TYPE "public"."billing_order_status" AS ENUM('pending', 'paid', 'cancelled');--> statement-breakpoint
CREATE TABLE "billing_orders" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"plan_id" uuid NOT NULL,
	"months" integer NOT NULL,
	"amount" bigint NOT NULL,
	"code" text NOT NULL,
	"status" "billing_order_status" DEFAULT 'pending' NOT NULL,
	"created_by" uuid,
	"paid_at" timestamp with time zone,
	"paid_via" text,
	"period_start" timestamp with time zone,
	"period_end" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "billing_orders_code_unique" UNIQUE("code")
);
--> statement-breakpoint
ALTER TABLE "billing_orders" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "stayly_payments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"provider_txn_id" text NOT NULL,
	"amount" bigint NOT NULL,
	"paid_at" timestamp with time zone NOT NULL,
	"content" text,
	"status" text NOT NULL,
	"order_id" uuid,
	"note" text,
	"raw" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "stayly_payments_providerTxnId_unique" UNIQUE("provider_txn_id")
);
--> statement-breakpoint
ALTER TABLE "stayly_payments" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "tenants" ADD COLUMN "paid_until" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "tenants" ADD COLUMN "suspend_reason" text;--> statement-breakpoint
ALTER TABLE "tenants" ADD COLUMN "last_billing_notice" text;--> statement-breakpoint
ALTER TABLE "billing_orders" ADD CONSTRAINT "billing_orders_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "billing_orders" ADD CONSTRAINT "billing_orders_plan_id_plans_id_fk" FOREIGN KEY ("plan_id") REFERENCES "public"."plans"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "billing_orders" ADD CONSTRAINT "billing_orders_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stayly_payments" ADD CONSTRAINT "stayly_payments_order_id_billing_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."billing_orders"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "billing_orders_tenant_id_created_at_index" ON "billing_orders" USING btree ("tenant_id","created_at");--> statement-breakpoint
CREATE INDEX "stayly_payments_status_created_at_index" ON "stayly_payments" USING btree ("status","created_at");--> statement-breakpoint
CREATE POLICY "billing_orders_select_own" ON "billing_orders" AS PERMISSIVE FOR SELECT TO "stayly_app" USING (tenant_id = nullif(current_setting('app.tenant_id', true), '')::uuid);--> statement-breakpoint
-- The app may only change a workspace's name and settings; plan, status, trial and
-- paid-until are written by Stayly (admin connection) after a payment or by staff.
REVOKE UPDATE ON "tenants" FROM "stayly_app";--> statement-breakpoint
GRANT UPDATE ("name", "settings", "updated_at") ON "tenants" TO "stayly_app";
