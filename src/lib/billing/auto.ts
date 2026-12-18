import "server-only";
import { and, desc, eq, inArray, isNull, lte, sql } from "drizzle-orm";
import { adminDb, withTenant, type Tx } from "@/db";
import { auditLogs, invoices, properties, tenants } from "@/db/schema";
import { audit } from "@/lib/audit";
import { todayInVietnam } from "@/lib/time";
import { draftInvoices, lockInvoicing, markIssued } from "./generate";
import { periodOf } from "./period";
import { reportError } from "@/lib/observability/report";

/**
 * The monthly invoice job, run once a day by Vercel Cron.
 *
 * For every open workspace that turned it on, each property's invoices for the current
 * month are drafted from its billing day ("ngày chốt số") onward. A contract still
 * missing meter readings is skipped and tried again the next day, so its invoice
 * appears the morning after the readings are entered. A contract is drafted at most
 * once per month (invoice_auto_runs), and in "issue" mode the new drafts are issued.
 *
 * Each workspace runs in its own RLS-scoped transaction: one failure does not stop the rest.
 */

export type AutoInvoiceMode = "draft" | "issue";

export type AutoRunSummary = {
  period: string;
  workspaces: number;
  created: number;
  issued: number;
  failed: number;
};

export async function runAutoInvoicing(now: Date = new Date()): Promise<AutoRunSummary> {
  const today = todayInVietnam(now);
  const period = periodOf(today);
  const day = Number(today.slice(8, 10));

  const workspaces = await adminDb
    .select({ id: tenants.id, mode: sql<AutoInvoiceMode>`${tenants.settings}->>'autoInvoice'` })
    .from(tenants)
    .where(
      and(
        inArray(tenants.status, ["trialing", "active", "past_due"]),
        sql`${tenants.settings}->>'autoInvoice' in ('draft', 'issue')`,
      ),
    );

  const summary: AutoRunSummary = { period, workspaces: workspaces.length, created: 0, issued: 0, failed: 0 };

  for (const ws of workspaces) {
    try {
      const res = await runForWorkspace(ws.id, ws.mode, period, day, today);
      summary.created += res.created;
      summary.issued += res.issued;
    } catch (err) {
      summary.failed += 1;
      reportError("auto-invoice", err, { tenantId: ws.id });
    }
  }
  return summary;
}

async function runForWorkspace(tenantId: string, mode: AutoInvoiceMode, period: string, day: number, today: string) {
  return withTenant({ tenantId }, async (tx) => {
    await lockInvoicing(tx, tenantId);

    const due = await tx
      .select({ id: properties.id })
      .from(properties)
      .where(and(isNull(properties.archivedAt), lte(properties.billingDay, day)));
    const { created, skipped } = await draftInvoices(tx, tenantId, period, {
      propertyIds: due.map((p) => p.id),
      auto: true,
    });

    let issued = 0;
    if (mode === "issue") {
      const ids = created.filter((c) => c.total > 0).map((c) => c.id);
      const rows = ids.length
        ? await tx.select({ id: invoices.id, roomId: invoices.roomId }).from(invoices).where(inArray(invoices.id, ids))
        : [];
      for (const inv of rows) await markIssued(tx, inv, today);
      issued = rows.length;
    }

    if (created.length) {
      await audit(tx, {
        tenantId,
        actorUserId: null,
        action: "invoices.auto_generate",
        entity: "invoice",
        data: { period, mode, created: created.length, issued, skipped: skipped.slice(0, 50) },
      });
    }
    return { created: created.length, issued };
  });
}

/** The latest run of the job in this workspace for the period, for the invoices page. */
export async function lastAutoRun(tx: Tx, period: string) {
  const [row] = await tx
    .select({ at: auditLogs.createdAt, data: auditLogs.data })
    .from(auditLogs)
    .where(and(eq(auditLogs.action, "invoices.auto_generate"), sql`${auditLogs.data}->>'period' = ${period}`))
    .orderBy(desc(auditLogs.createdAt))
    .limit(1);
  return row ? { at: row.at, data: row.data as { created: number; issued: number; mode: AutoInvoiceMode } } : null;
}
