"use server";

import { eq } from "drizzle-orm";
import { refresh } from "next/cache";
import { adminDb } from "@/db";
import { billingOrders } from "@/db/schema";
import { requirePlatformAdmin } from "@/lib/admin/auth";
import {
  applyTransferToOrder,
  confirmOrderManually,
  dismissTransfer,
} from "@/lib/subscription/billing";
import { formatDay } from "@/lib/time";
import type { FormState } from "./form-state";

/* Stayly staff settling plan payments by hand. Each re-checks the admin session. */

export async function confirmOrder(orderId: string): Promise<FormState> {
  const session = await requirePlatformAdmin();
  const res = await confirmOrderManually(orderId, session.user.id);
  if ("error" in res) return { error: res.error };
  refresh();
  return {
    message: `Đã xác nhận. Workspace dùng được tới hết ngày ${formatDay(res.until)}.`,
  };
}

export async function applyTransfer(
  paymentId: string,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const session = await requirePlatformAdmin();
  const code = String(formData.get("code") ?? "")
    .trim()
    .toUpperCase();
  if (!code)
    return { fieldErrors: { code: "Nhập mã đơn (STY…)." }, values: { code } };
  const [order] = await adminDb
    .select({ id: billingOrders.id })
    .from(billingOrders)
    .where(eq(billingOrders.code, code));
  if (!order)
    return {
      fieldErrors: { code: "Không có đơn nào mang mã này." },
      values: { code },
    };
  const res = await applyTransferToOrder(paymentId, order.id, session.user.id);
  if ("error" in res) return { error: res.error, values: { code } };
  refresh();
  return {
    message: `Đã gán vào đơn ${code}. Workspace dùng được tới hết ngày ${formatDay(res.until)}.`,
  };
}

export async function ignoreTransfer(
  paymentId: string,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const session = await requirePlatformAdmin();
  const note = String(formData.get("note") ?? "").trim();
  if (!note)
    return { fieldErrors: { note: "Ghi lý do, ví dụ: đã hoàn tiền." } };
  if (note.length > 300)
    return { fieldErrors: { note: "Tối đa 300 ký tự." }, values: { note } };
  const res = await dismissTransfer(paymentId, note, session.user.id);
  if ("error" in res) return { error: res.error };
  refresh();
  return { message: "Đã bỏ qua khoản này." };
}
