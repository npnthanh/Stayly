import { timingSafeEqual } from "node:crypto";
import { connection } from "next/server";
import { env } from "@/env";
import { runAutoInvoicing } from "@/lib/billing/auto";

/**
 * Daily monthly-invoice job. Vercel Cron calls it with `Authorization: Bearer $CRON_SECRET`
 * (schedule in vercel.json); anyone else gets 401. Safe to call twice: a contract is
 * drafted at most once per month.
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

  const summary = await runAutoInvoicing();
  console.log("[auto-invoice]", JSON.stringify(summary));
  return Response.json({ ok: summary.failed === 0, ...summary }, { status: summary.failed ? 500 : 200 });
}
