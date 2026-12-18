import "server-only";
import { and, count, eq, inArray, ne } from "drizzle-orm";
import { adminDb, type Tx } from "@/db";
import { billingOrders, memberships, plans, platformAuditLogs, rooms, staylyPayments, subscriptions, tenants, users } from "@/db/schema";
import { env } from "@/env";
import { sendEmail, simpleEmail } from "@/lib/email/send";
import { formatVnd } from "@/lib/money";
import { bankByBin } from "@/lib/payments/banks";
import { extractPaymentRefs, generatePaymentRef } from "@/lib/payments/reference";
import { sepayDate, type SepayTransaction } from "@/lib/payments/sepay";
import { formatDay } from "@/lib/time";
import { BILLING_CODE_PREFIX, lockDate, nextBillingStep, purchasedPeriod, termPrice, type TermMonths } from "./rules";

/*
 * Stayly's own billing. Landlords pay by bank transfer to Stayly's account with a
 * per-order code (STY…); SePay reports the transfer and the plan is extended at once.
 * Everything here writes through the admin connection: the app role may not change a
 * workspace's plan, status or paid-until (column grants, see migration 0008).
 */

export function staylyBank() {
  if (!env.STAYLY_BANK_BIN || !env.STAYLY_BANK_ACCOUNT_NUMBER || !env.STAYLY_BANK_ACCOUNT_NAME) return null;
  return {
    bankBin: env.STAYLY_BANK_BIN,
    bankName: bankByBin(env.STAYLY_BANK_BIN)?.name ?? env.STAYLY_BANK_BIN,
    accountNumber: env.STAYLY_BANK_ACCOUNT_NUMBER,
    accountName: env.STAYLY_BANK_ACCOUNT_NAME,
  };
}

async function auditPlatform(tx: Tx, entry: { actorUserId: string | null; tenantId: string; action: string; data?: unknown }) {
  await tx.insert(platformAuditLogs).values({ ...entry, data: entry.data ?? null });
}

/** A new pending order; any older pending order of the workspace is cancelled. */
export async function createOrder(opts: { tenantId: string; userId: string; planId: string; months: TermMonths }) {
  return adminDb.transaction(async (tx) => {
    const [plan] = await tx.select().from(plans).where(and(eq(plans.id, opts.planId), eq(plans.isActive, true)));
    if (!plan || plan.priceMonthly <= 0) return { error: "Chọn gói trả phí." } as const;
    const [{ n }] = await tx.select({ n: count() }).from(rooms).where(eq(rooms.tenantId, opts.tenantId));
    if (plan.maxRooms !== null && n > plan.maxRooms) {
      return { error: `Workspace đang có ${n} phòng, gói ${plan.name} chỉ cho ${plan.maxRooms}. Chọn gói lớn hơn.` } as const;
    }

    await tx
      .update(billingOrders)
      .set({ status: "cancelled" })
      .where(and(eq(billingOrders.tenantId, opts.tenantId), eq(billingOrders.status, "pending")));
    const [order] = await tx
      .insert(billingOrders)
      .values({
        tenantId: opts.tenantId,
        planId: plan.id,
        months: opts.months,
        amount: termPrice(plan.priceMonthly, opts.months),
        code: generatePaymentRef(BILLING_CODE_PREFIX),
        createdBy: opts.userId,
      })
      .returning();
    return { order } as const;
  });
}

/**
 * Marks an order paid and extends the workspace: plan switched, status active, unlocked
 * if it was locked for non-payment (a lock by staff stays). Call with the order locked.
 */
async function fulfil(tx: Tx, order: typeof billingOrders.$inferSelect, via: "sepay" | "manual", actorUserId: string | null) {
  const [t] = await tx
    .select({
      status: tenants.status,
      planId: tenants.planId,
      trialEndsAt: tenants.trialEndsAt,
      paidUntil: tenants.paidUntil,
      suspendReason: tenants.suspendReason,
      priceMonthly: plans.priceMonthly,
    })
    .from(tenants)
    .leftJoin(plans, eq(plans.id, tenants.planId))
    .where(eq(tenants.id, order.tenantId))
    .for("update", { of: tenants });
  const [plan] = await tx.select().from(plans).where(eq(plans.id, order.planId));
  const now = new Date();
  const period = purchasedPeriod({
    now,
    months: order.months as TermMonths,
    current: { planId: t.planId, priceMonthly: t.priceMonthly ?? 0, status: t.status, trialEndsAt: t.trialEndsAt, paidUntil: t.paidUntil },
    plan: { id: plan.id, priceMonthly: plan.priceMonthly },
  });

  const lockedByStaff = (t.status === "suspended" && t.suspendReason !== "billing") || t.status === "cancelled";
  await tx
    .update(tenants)
    .set({
      planId: plan.id,
      paidUntil: period.end,
      lastBillingNotice: null,
      ...(lockedByStaff ? {} : { status: "active" as const, suspendReason: null }),
    })
    .where(eq(tenants.id, order.tenantId));
  await tx
    .update(billingOrders)
    .set({ status: "paid", paidAt: now, paidVia: via, periodStart: period.start, periodEnd: period.end })
    .where(eq(billingOrders.id, order.id));
  await tx.insert(subscriptions).values({
    tenantId: order.tenantId,
    planId: plan.id,
    status: "active",
    currentPeriodStart: period.start,
    currentPeriodEnd: period.end,
  });
  await auditPlatform(tx, {
    actorUserId,
    tenantId: order.tenantId,
    action: "billing.order_paid",
    data: { code: order.code, plan: plan.name, months: order.months, amount: order.amount, via, until: period.end.toISOString() },
  });
  return { plan, period, lockedByStaff };
}

/** Staff confirm an order paid by hand (cash, or a transfer SePay missed). */
export async function confirmOrderManually(orderId: string, actorUserId: string) {
  return adminDb.transaction(async (tx) => {
    const [order] = await tx.select().from(billingOrders).where(eq(billingOrders.id, orderId)).for("update");
    if (!order) return { error: "Không tìm thấy đơn." } as const;
    if (order.status === "paid") return { error: "Đơn này đã thanh toán." } as const;
    const res = await fulfil(tx, order, "manual", actorUserId);
    return { until: res.period.end } as const;
  });
}

/** Staff apply a transfer that matched nothing (or too little) to an order. */
export async function applyTransferToOrder(paymentId: string, orderId: string, actorUserId: string) {
  return adminDb.transaction(async (tx) => {
    const [p] = await tx.select().from(staylyPayments).where(eq(staylyPayments.id, paymentId)).for("update");
    const [order] = await tx.select().from(billingOrders).where(eq(billingOrders.id, orderId)).for("update");
    if (!p || !order) return { error: "Không tìm thấy khoản tiền hoặc đơn." } as const;
    if (p.status === "matched" || p.status === "resolved") return { error: "Khoản này đã xử lý." } as const;
    if (order.status === "paid") return { error: "Đơn này đã thanh toán." } as const;
    const res = await fulfil(tx, order, "manual", actorUserId);
    await tx.update(staylyPayments).set({ status: "resolved", orderId: order.id }).where(eq(staylyPayments.id, p.id));
    return { until: res.period.end } as const;
  });
}

/** Staff mark a transfer as not a plan payment. */
export async function dismissTransfer(paymentId: string, note: string, actorUserId: string) {
  return adminDb.transaction(async (tx) => {
    const [p] = await tx
      .update(staylyPayments)
      .set({ status: "resolved", note })
      .where(and(eq(staylyPayments.id, paymentId), inArray(staylyPayments.status, ["unmatched", "underpaid"])))
      .returning({ amount: staylyPayments.amount, content: staylyPayments.content });
    if (!p) return { error: "Khoản này đã xử lý." } as const;
    await tx.insert(platformAuditLogs).values({ actorUserId, action: "billing.transfer_dismissed", data: { amount: p.amount, content: p.content, note } });
    return {} as const;
  });
}

export type StaylyReceiveResult = "duplicate" | "matched" | "underpaid" | "unmatched";

/**
 * One transfer into Stayly's account. Pays the order whose code is in the content when
 * the amount covers it (a cancelled order still counts: the landlord paid that QR).
 * Anything else waits for staff on /admin/billing. Idempotent per SePay id.
 */
export async function receiveStaylyTransfer(txn: SepayTransaction, raw: unknown): Promise<StaylyReceiveResult> {
  const result = await adminDb.transaction(async (tx) => {
    const [p] = await tx
      .insert(staylyPayments)
      .values({ providerTxnId: txn.id, amount: txn.transferAmount, paidAt: sepayDate(txn.transactionDate), content: txn.content ?? null, status: "unmatched", raw: raw as object })
      .onConflictDoNothing()
      .returning({ id: staylyPayments.id });
    if (!p) return { status: "duplicate" as const };

    const codes = extractPaymentRefs([txn.content, txn.code].filter(Boolean).join(" "), BILLING_CODE_PREFIX);
    const [order] = codes.length
      ? await tx.select().from(billingOrders).where(and(inArray(billingOrders.code, codes), ne(billingOrders.status, "paid"))).limit(1).for("update")
      : [];
    if (!order) return { status: "unmatched" as const };
    if (txn.transferAmount < order.amount) {
      await tx.update(staylyPayments).set({ status: "underpaid", orderId: order.id }).where(eq(staylyPayments.id, p.id));
      return { status: "underpaid" as const };
    }

    const res = await fulfil(tx, order, "sepay", null);
    const extra = txn.transferAmount - order.amount;
    await tx
      .update(staylyPayments)
      .set({ status: "matched", orderId: order.id, note: extra > 0 ? `Trả dư ${formatVnd(extra)}` : null })
      .where(eq(staylyPayments.id, p.id));
    return { status: "matched" as const, tenantId: order.tenantId, plan: res.plan.name, until: res.period.end };
  });

  if (result.status === "matched") {
    await emailOwners(result.tenantId, (name) =>
      simpleEmail({
        to: "",
        subject: "Stayly đã nhận tiền gia hạn",
        lines: [`Chào ${name},`, `Stayly đã nhận tiền. Gói ${result.plan} dùng được tới hết ngày ${formatDay(result.until)}.`, "Cảm ơn bạn đã dùng Stayly!"],
      }),
    );
  }
  return result.status;
}

/** Switches to the free plan (≤ its room limit). Any paid time left is given up. */
export async function switchToFree(tenantId: string, userId: string) {
  return adminDb.transaction(async (tx) => {
    const [free] = await tx.select().from(plans).where(eq(plans.code, "free"));
    if (!free) return { error: "Stayly chưa có gói miễn phí." } as const;
    const [t] = await tx.select({ status: tenants.status, suspendReason: tenants.suspendReason }).from(tenants).where(eq(tenants.id, tenantId)).for("update");
    if (t.status === "cancelled" || (t.status === "suspended" && t.suspendReason !== "billing")) {
      return { error: "Workspace đang bị Stayly khóa. Liên hệ Stayly." } as const;
    }
    const [{ n }] = await tx.select({ n: count() }).from(rooms).where(eq(rooms.tenantId, tenantId));
    if (free.maxRooms !== null && n > free.maxRooms) {
      return { error: `Gói Miễn phí cho tối đa ${free.maxRooms} phòng; workspace đang có ${n} phòng.` } as const;
    }
    await tx
      .update(tenants)
      .set({ planId: free.id, status: "active", paidUntil: null, suspendReason: null, lastBillingNotice: null })
      .where(eq(tenants.id, tenantId));
    await tx.update(billingOrders).set({ status: "cancelled" }).where(and(eq(billingOrders.tenantId, tenantId), eq(billingOrders.status, "pending")));
    await auditPlatform(tx, { actorUserId: userId, tenantId, action: "billing.switch_free" });
    return { ok: true } as const;
  });
}

/* ------------------------------- daily job ------------------------------- */

/** Expires trials and paid periods, locks after the grace period, sends reminders. */
export async function runBillingJob(now: Date = new Date()) {
  const rows = await adminDb
    .select({
      id: tenants.id,
      name: tenants.name,
      status: tenants.status,
      trialEndsAt: tenants.trialEndsAt,
      paidUntil: tenants.paidUntil,
      suspendReason: tenants.suspendReason,
      lastBillingNotice: tenants.lastBillingNotice,
    })
    .from(tenants)
    .where(inArray(tenants.status, ["trialing", "active", "past_due"]));

  const summary = { checked: rows.length, pastDue: 0, suspended: 0, reminded: 0 };
  for (const t of rows) {
    const step = nextBillingStep(t, now);
    if (!step) continue;
    if (step.status) {
      await adminDb.transaction(async (tx) => {
        await tx
          .update(tenants)
          .set({ status: step.status!, ...(step.status === "suspended" ? { suspendReason: "billing" } : {}) })
          .where(and(eq(tenants.id, t.id), eq(tenants.status, t.status)));
        await auditPlatform(tx, { actorUserId: null, tenantId: t.id, action: `billing.${step.status}` });
      });
      if (step.status === "past_due") summary.pastDue += 1;
      else summary.suspended += 1;
    }
    if (t.lastBillingNotice !== step.notice) {
      await adminDb.update(tenants).set({ lastBillingNotice: step.notice }).where(eq(tenants.id, t.id));
      await emailOwners(t.id, (name) => noticeEmail(step.notice, name, t));
      summary.reminded += 1;
    }
  }
  return summary;
}

function noticeEmail(notice: string, name: string, t: { name: string; trialEndsAt: Date | null; paidUntil: Date | null }) {
  const link = { label: "Gia hạn Stayly", url: `${env.APP_URL}/app/billing` };
  const end = t.paidUntil ?? t.trialEndsAt;
  const lock = lockDate(t);
  const kind = notice.split(":")[0];
  const lines =
    kind === "expiring"
      ? [`Chào ${name},`, `${t.paidUntil ? "Gói Stayly" : "Thời gian dùng thử"} của "${t.name}" hết hạn ngày ${formatDay(end)}.`, "Gia hạn trước để không bị gián đoạn."]
      : kind === "past_due"
        ? [`Chào ${name},`, `"${t.name}" đã hết hạn và đang quá hạn thanh toán.`, `Bạn vẫn dùng bình thường tới ${formatDay(lock)}; sau ngày đó workspace bị khóa cho tới khi gia hạn. Dữ liệu vẫn được giữ nguyên.`]
        : [`Chào ${name},`, `"${t.name}" đã bị tạm khóa vì chưa gia hạn. Dữ liệu vẫn được giữ nguyên, link hóa đơn đã gửi người thuê vẫn mở được.`, "Gia hạn là workspace mở lại ngay."];
  return simpleEmail({ to: "", subject: kind === "expiring" ? "Stayly sắp hết hạn" : kind === "past_due" ? "Stayly đã hết hạn" : "Workspace Stayly đã bị tạm khóa", lines, button: link });
}

async function emailOwners(tenantId: string, build: (firstName: string) => ReturnType<typeof simpleEmail>) {
  const owners = await adminDb
    .select({ email: users.email, fullName: users.fullName })
    .from(memberships)
    .innerJoin(users, eq(users.id, memberships.userId))
    .where(and(eq(memberships.tenantId, tenantId), eq(memberships.role, "owner")));
  for (const o of owners) {
    const first = o.fullName.trim().split(/\s+/).pop() ?? o.fullName;
    await sendEmail({ ...build(first), to: o.email });
  }
}
