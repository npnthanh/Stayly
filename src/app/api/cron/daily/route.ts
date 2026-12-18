import { timingSafeEqual } from "node:crypto";
import { connection } from "next/server";
import { env } from "@/env";
import { runAutoInvoicing } from "@/lib/billing/auto";
import { runBillingJob } from "@/lib/subscription/billing";
import { reportError } from "@/lib/observability/report";

/**
 * Daily jobs, called by Vercel Cron with `Authorization: Bearer $CRON_SECRET` (schedule in
 * vercel.json): first Stayly's own billing (expire, lock, remind), then landlords'
 * monthly invoices. Both are safe to run twice.
 */
export const maxDuration = 60;

export async function GET(request: Request) {
  await connection();
  if (!env.CRON_SECRET) return Response.json({ ok: false, error: "CRON_SECRET is not set" }, { status: 503 });

  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${env.CRON_SECRET}`);
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) {
    return Response.json({ ok: false }, { status: 401 });
  }

  const billing = await runBillingJob().catch((err) => {
    reportError("billing-job", err);
    return { error: true as const };
  });
  const invoices = await runAutoInvoicing();
  console.log("[billing]", JSON.stringify(billing));
  console.log("[auto-invoice]", JSON.stringify(invoices));
  const ok = !("error" in billing) && invoices.failed === 0;
  return Response.json({ ok, billing, invoices }, { status: ok ? 200 : 500 });
}
