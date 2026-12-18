import "server-only";
import { desc, eq, inArray } from "drizzle-orm";
import { adminDb } from "@/db";
import { billingOrders, plans, staylyPayments, tenants } from "@/db/schema";
import { requirePlatformAdmin } from "./auth";

/** What /admin/billing shows: orders waiting for money, transfers waiting for staff, recent payments. */
export async function adminBilling() {
  await requirePlatformAdmin();
  const orderCols = {
    id: billingOrders.id,
    code: billingOrders.code,
    amount: billingOrders.amount,
    months: billingOrders.months,
    status: billingOrders.status,
    createdAt: billingOrders.createdAt,
    paidAt: billingOrders.paidAt,
    paidVia: billingOrders.paidVia,
    periodEnd: billingOrders.periodEnd,
    tenantId: billingOrders.tenantId,
    tenantName: tenants.name,
    planName: plans.name,
  };
  const [pending, paid, transfers] = await Promise.all([
    adminDb
      .select(orderCols)
      .from(billingOrders)
      .innerJoin(tenants, eq(tenants.id, billingOrders.tenantId))
      .innerJoin(plans, eq(plans.id, billingOrders.planId))
      .where(eq(billingOrders.status, "pending"))
      .orderBy(desc(billingOrders.createdAt))
      .limit(100),
    adminDb
      .select(orderCols)
      .from(billingOrders)
      .innerJoin(tenants, eq(tenants.id, billingOrders.tenantId))
      .innerJoin(plans, eq(plans.id, billingOrders.planId))
      .where(eq(billingOrders.status, "paid"))
      .orderBy(desc(billingOrders.paidAt))
      .limit(30),
    adminDb
      .select({
        id: staylyPayments.id,
        amount: staylyPayments.amount,
        paidAt: staylyPayments.paidAt,
        content: staylyPayments.content,
        status: staylyPayments.status,
        orderCode: billingOrders.code,
        orderAmount: billingOrders.amount,
        orderStatus: billingOrders.status,
      })
      .from(staylyPayments)
      .leftJoin(billingOrders, eq(billingOrders.id, staylyPayments.orderId))
      .where(inArray(staylyPayments.status, ["unmatched", "underpaid"]))
      .orderBy(desc(staylyPayments.paidAt))
      .limit(100),
  ]);
  return { pending, paid, transfers };
}
