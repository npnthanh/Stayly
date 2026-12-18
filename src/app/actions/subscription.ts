"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { requireWorkspaceForBilling } from "@/lib/auth/dal";
import { createOrder, staylyBank, switchToFree } from "@/lib/subscription/billing";
import { isTerm } from "@/lib/subscription/rules";
import type { FormState } from "./form-state";

/** Only the owner pays, also when the workspace is locked for non-payment. */
async function requireOwner() {
  const ctx = await requireWorkspaceForBilling();
  if (ctx.workspace.role !== "owner") return null;
  return ctx;
}

export async function createBillingOrder(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await requireOwner();
  if (!ctx) return { error: "Chỉ chủ trọ gia hạn được gói." };
  if (!staylyBank()) return { error: "Stayly chưa mở thanh toán chuyển khoản. Liên hệ Stayly." };
  const planId = z.uuid().safeParse(formData.get("planId"));
  const months = Number(formData.get("months"));
  if (!planId.success) return { error: "Chọn gói." };
  if (!isTerm(months)) return { error: "Chọn số tháng." };

  const res = await createOrder({ tenantId: ctx.workspace.id, userId: ctx.session.user.id, planId: planId.data, months });
  if ("error" in res) return { error: res.error };
  refresh();
  return { message: "Đã tạo mã thanh toán. Quét mã QR bên dưới để chuyển khoản." };
}

export async function switchToFreePlan(): Promise<FormState> {
  const ctx = await requireOwner();
  if (!ctx) return { error: "Chỉ chủ trọ đổi được gói." };
  const res = await switchToFree(ctx.workspace.id, ctx.session.user.id);
  if ("error" in res) return { error: res.error };
  refresh();
  return { message: "Đã chuyển sang gói Miễn phí." };
}
