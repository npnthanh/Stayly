CREATE TABLE "invoice_auto_runs" (
	"tenant_id" uuid NOT NULL,
	"contract_id" uuid NOT NULL,
	"period" date NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "invoice_auto_runs_contract_id_period_pk" PRIMARY KEY("contract_id","period")
);
--> statement-breakpoint
ALTER TABLE "invoice_auto_runs" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "invoice_auto_runs" ADD CONSTRAINT "invoice_auto_runs_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "invoice_auto_runs" ADD CONSTRAINT "invoice_auto_runs_contract_fk" FOREIGN KEY ("tenant_id","contract_id") REFERENCES "public"."contracts"("tenant_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE POLICY "invoice_auto_runs_tenant_isolation" ON "invoice_auto_runs" AS PERMISSIVE FOR ALL TO "stayly_app" USING (tenant_id = nullif(current_setting('app.tenant_id', true), '')::uuid) WITH CHECK (tenant_id = nullif(current_setting('app.tenant_id', true), '')::uuid);