"use server";

import { count, eq } from "drizzle-orm";
import { refresh } from "next/cache";
import { z } from "zod";
import { adminDb, type Tx } from "@/db";
import { plans, platformAuditLogs, rooms, tenants } from "@/db/schema";
import { requirePlatformAdmin } from "@/lib/admin/auth";
import { invalid, read, requiredInt } from "@/lib/form-fields";
import { formatDay } from "@/lib/time";
import { TENANT_STATUS, TENANT_STATUSES, isLocked } from "@/lib/workspace-status";
import type { FormState } from "./form-state";

/*
 * Stayly staff actions on a landlord's workspace. Each one re-checks the admin
 * session itself, locks the workspace row, and records who did what in
 * platform_audit_logs in the same transaction.
 */

const DAY = 86_400_000;

async function lockTenant(tx: Tx, id: string) {
  const [t] = await tx
    .select({ id: tenants.id, status: tenants.status, planId: tenants.planId, trialEndsAt: tenants.trialEndsAt, paidUntil: tenants.paidUntil, suspendReason: tenants.suspendReason })
    .from(tenants)
    .where(eq(tenants.id, id))
    .for("update");
  return t ?? null;
}

async function log(tx: Tx, actorUserId: string, tenantId: string, action: string, data: unknown) {
  await tx.insert(platformAuditLogs).values({ actorUserId, tenantId, action, data });
}

const NOT_FOUND: FormState = { error: "Không tìm thấy workspace này." };

/* --------------------------------- plan -------------------------------- */

export async function changePlan(tenantId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const session = await requirePlatformAdmin();
  const id = z.uuid().parse(tenantId);
  const planId = z.uuid().safeParse(formData.get("planId"));
  if (!planId.success) return { fieldErrors: { planId: "Chọn gói." } };

  return adminDb.transaction(async (tx) => {
    const t = await lockTenant(tx, id);
    if (!t) return NOT_FOUND;
    const [plan] = await tx.select().from(plans).where(eq(plans.id, planId.data));
    if (!plan) return { fieldErrors: { planId: "Gói không tồn tại." } };
    if (t.planId === plan.id) return { message: `Workspace đang dùng gói ${plan.name}.` };

    const [old] = t.planId ? await tx.select({ name: plans.name }).from(plans).where(eq(plans.id, t.planId)) : [];
    await tx.update(tenants).set({ planId: plan.id }).where(eq(tenants.id, id));
    await log(tx, session.user.id, id, "tenant.change_plan", { from: old?.name ?? null, to: plan.name });

    const [{ n }] = await tx.select({ n: count() }).from(rooms).where(eq(rooms.tenantId, id));
    refresh();
    const over = plan.maxRooms !== null && n > plan.maxRooms;
    return {
      message:
        `Đã chuyển sang gói ${plan.name}.` +
        (over ? ` Workspace đang có ${n} phòng, vượt giới hạn ${plan.maxRooms}: chủ trọ sẽ không thêm được phòng mới.` : ""),
    };
  });
}

/* -------------------------------- status ------------------------------- */

const statusSchema = z
  .object({
    status: z.enum(TENANT_STATUSES, { message: "Chọn trạng thái." }),
    reason: z.string().trim().max(500, "Tối đa 500 ký tự."),
  })
  .refine((v) => !isLocked(v.status) || v.reason.length >= 3, {
    path: ["reason"],
    message: "Ghi lý do khóa hoặc hủy (chủ trọ hỏi lại thì còn biết).",
  });

export async function changeStatus(tenantId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const session = await requirePlatformAdmin();
  const id = z.uuid().parse(tenantId);
  const parsed = statusSchema.safeParse(read(formData, ["status", "reason"]));
  if (!parsed.success) return invalid(parsed.error, formData);
  const { status } = parsed.data;

  return adminDb.transaction(async (tx) => {
    const t = await lockTenant(tx, id);
    if (!t) return NOT_FOUND;
    if (t.status === status) return { message: `Workspace đang ở trạng thái ${TENANT_STATUS[status].label}.` };

    // A lock set here is staff's: a later payment does not lift it (see subscription/billing.ts).
    await tx
      .update(tenants)
      .set({ status, suspendReason: isLocked(status) ? "admin" : null, lastBillingNotice: null })
      .where(eq(tenants.id, id));
    await log(tx, session.user.id, id, "tenant.change_status", {
      from: t.status,
      to: status,
      reason: parsed.data.reason || null,
    });
    refresh();
    return {
      message:
        `Đã chuyển sang ${TENANT_STATUS[status].label}.` +
        (isLocked(status) ? " Thành viên không mở được workspace nữa; link hóa đơn đã gửi vẫn xem được." : ""),
    };
  });
}

/* --------------------------------- trial ------------------------------- */

const trialSchema = z.object({ days: requiredInt({ min: 1, max: 90, label: "Số ngày" }) });

export async function extendTrial(tenantId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const session = await requirePlatformAdmin();
  const id = z.uuid().parse(tenantId);
  const parsed = trialSchema.safeParse(read(formData, ["days"]));
  if (!parsed.success) return invalid(parsed.error, formData);

  return adminDb.transaction(async (tx) => {
    const t = await lockTenant(tx, id);
    if (!t) return NOT_FOUND;
    // A trial that ran out (past due, or locked for non-payment) can be reopened too,
    // as long as the workspace never paid.
    const reopenable = t.status === "past_due" || (t.status === "suspended" && t.suspendReason === "billing");
    if (t.paidUntil || !(t.status === "trialing" || reopenable)) {
      return { error: "Chỉ gia hạn dùng thử cho workspace chưa trả tiền lần nào và không bị khóa bởi quản trị viên." };
    }

    // Extend from today if the trial has already ended, so the days are not lost.
    const from = Math.max(Date.now(), t.trialEndsAt?.getTime() ?? 0);
    const trialEndsAt = new Date(from + parsed.data.days * DAY);
    await tx
      .update(tenants)
      .set({ trialEndsAt, status: "trialing", suspendReason: null, lastBillingNotice: null })
      .where(eq(tenants.id, id));
    await log(tx, session.user.id, id, "tenant.extend_trial", {
      days: parsed.data.days,
      from: t.trialEndsAt?.toISOString() ?? null,
      to: trialEndsAt.toISOString(),
    });
    refresh();
    return { message: `Đã gia hạn dùng thử tới ${formatDay(trialEndsAt)}.` };
  });
}
