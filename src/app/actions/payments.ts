"use server";

import { and, eq, isNotNull } from "drizzle-orm";
import { refresh } from "next/cache";
import { z } from "zod";
import type { Tx } from "@/db";
import { payments } from "@/db/schema";
import { requireRole, tenantQuery } from "@/lib/auth/dal";
import { audit } from "@/lib/audit";
import { formatVnd } from "@/lib/money";
import { allocate, allocatedOf, syncPaymentStatus } from "@/lib/payments/allocate";
import type { FormState } from "./form-state";

/*
 * "Tiền vào": bank transfers SePay reported that were not (fully) matched to an invoice.
 * Only bank payments are handled here; cash is recorded on the invoice itself.
 */

const EDITORS = ["owner", "manager"] as const;
const uuid = z.uuid();

async function onBankPayment<T>(paymentId: string, fn: (tx: Tx, p: typeof payments.$inferSelect) => Promise<T>) {
  const id = uuid.parse(paymentId);
  return tenantQuery(async (tx) => {
    const [p] = await tx
      .select()
      .from(payments)
      .where(and(eq(payments.id, id), isNotNull(payments.providerTxnId)))
      .for("update");
    if (!p) return { error: "Không tìm thấy khoản tiền này." } as FormState;
    return fn(tx, p);
  });
}

/** Places what is left of a transfer on one invoice, up to what that invoice still owes. */
export async function assignPayment(paymentId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const { session, workspace } = await requireRole(...EDITORS);
  const invoiceId = uuid.safeParse(formData.get("invoiceId"));
  if (!invoiceId.success) return { fieldErrors: { invoiceId: "Chọn hóa đơn." } };

  const res = await onBankPayment(paymentId, async (tx, p) => {
    const left = p.amount - (await allocatedOf(tx, p.id));
    if (left <= 0) return { error: "Khoản này đã khớp hết." };
    const applied = await allocate(tx, { tenantId: workspace.id, paymentId: p.id, amount: left, invoiceIds: [invoiceId.data] });
    if (!applied) return { error: "Hóa đơn này không còn nợ." };
    await syncPaymentStatus(tx, p.id);
    await audit(tx, {
      tenantId: workspace.id,
      actorUserId: session.user.id,
      action: "payment.allocate",
      entity: "payment",
      entityId: p.id,
      data: { invoiceId: invoiceId.data, amount: applied },
    });
    return {
      message: applied < left ? `Đã gạch ${formatVnd(applied)}. Còn dư ${formatVnd(left - applied)}.` : `Đã gạch ${formatVnd(applied)}.`,
    };
  });
  refresh();
  return res;
}

/** Marks a transfer, or what is left of it, as not rent (or puts it back for review). */
export async function setPaymentIgnored(paymentId: string, ignored: boolean): Promise<FormState> {
  const { session, workspace } = await requireRole(...EDITORS);
  const res = await onBankPayment(paymentId, async (tx, p) => {
    if (ignored) {
      if ((await allocatedOf(tx, p.id)) >= p.amount) return { error: "Khoản này đã khớp hết." };
      await tx.update(payments).set({ status: "ignored" }).where(eq(payments.id, p.id));
    } else {
      await tx.update(payments).set({ status: "unmatched" }).where(eq(payments.id, p.id));
      await syncPaymentStatus(tx, p.id);
    }
    await audit(tx, {
      tenantId: workspace.id,
      actorUserId: session.user.id,
      action: ignored ? "payment.ignore" : "payment.unignore",
      entity: "payment",
      entityId: p.id,
    });
    return { message: ignored ? "Đã bỏ qua." : "Đã đưa lại vào danh sách cần xử lý." };
  });
  refresh();
  return res;
}
