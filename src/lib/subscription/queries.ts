import "server-only";
import { and, asc, count, desc, eq, gt } from "drizzle-orm";
import { adminDb } from "@/db";
import { billingOrders, plans, rooms, tenants } from "@/db/schema";
import { formatDay } from "@/lib/time";
import { lockDate } from "./rules";

/**
 * What the billing page shows. Read with the admin connection, always scoped to the
 * caller's workspace id from the DAL: a workspace locked for non-payment has no
 * tenantQuery, yet its owner must still see this page.
 */
export async function billingOverview(tenantId: string) {
  const [[t], [{ n }], planList, orders] = await Promise.all([
    adminDb
      .select({
        status: tenants.status,
        trialEndsAt: tenants.trialEndsAt,
        paidUntil: tenants.paidUntil,
        suspendReason: tenants.suspendReason,
        planId: tenants.planId,
        planCode: plans.code,
        planName: plans.name,
        maxRooms: plans.maxRooms,
        priceMonthly: plans.priceMonthly,
      })
      .from(tenants)
      .leftJoin(plans, eq(plans.id, tenants.planId))
      .where(eq(tenants.id, tenantId)),
    adminDb.select({ n: count() }).from(rooms).where(eq(rooms.tenantId, tenantId)),
    adminDb.select().from(plans).where(eq(plans.isActive, true)).orderBy(asc(plans.priceMonthly)),
    adminDb
      .select({
        id: billingOrders.id,
        code: billingOrders.code,
        status: billingOrders.status,
        months: billingOrders.months,
        amount: billingOrders.amount,
        createdAt: billingOrders.createdAt,
        paidAt: billingOrders.paidAt,
        periodEnd: billingOrders.periodEnd,
        planName: plans.name,
      })
      .from(billingOrders)
      .innerJoin(plans, eq(plans.id, billingOrders.planId))
      .where(and(eq(billingOrders.tenantId, tenantId), gt(billingOrders.createdAt, new Date(Date.now() - 3 * 365 * 86_400_000))))
      .orderBy(desc(billingOrders.createdAt))
      .limit(30),
  ]);
  return {
    tenant: t,
    roomCount: n,
    plans: planList,
    pending: orders.find((o) => o.status === "pending") ?? null,
    paid: orders.filter((o) => o.status === "paid"),
  };
}

/** The renewal reminder shown on every app page, or null when nothing is due soon. */
export async function billingReminder(tenantId: string, now: Date = new Date()): Promise<string | null> {
  const [t] = await adminDb
    .select({ status: tenants.status, trialEndsAt: tenants.trialEndsAt, paidUntil: tenants.paidUntil })
    .from(tenants)
    .where(eq(tenants.id, tenantId));
  if (!t) return null;
  if (t.status === "past_due") return `Gói Stayly đã hết hạn. Workspace sẽ bị khóa ngày ${formatDay(lockDate(t))} nếu chưa gia hạn.`;
  const end = t.paidUntil ?? t.trialEndsAt;
  const expiring = t.status === "trialing" || (t.status === "active" && t.paidUntil !== null);
  if (!expiring || !end) return null;
  const daysLeft = Math.ceil((end.getTime() - now.getTime()) / 86_400_000);
  if (daysLeft > 5) return null;
  return `${t.status === "trialing" ? "Dùng thử" : "Gói Stayly"} còn ${Math.max(daysLeft, 0)} ngày (hết hạn ${formatDay(end)}).`;
}
