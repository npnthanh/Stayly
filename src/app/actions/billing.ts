"use server";

import { and, eq, inArray, like, sql } from "drizzle-orm";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { Tx } from "@/db";
import {
  contracts,
  invoiceLines,
  invoices,
  meterReadings,
  paymentAllocations,
  payments,
  properties,
  rooms,
} from "@/db/schema";
import { requireRole, tenantQuery } from "@/lib/auth/dal";
import { audit } from "@/lib/audit";
import { parseMeterValue } from "@/lib/billing/build";
import {
  MANUAL,
  computeContractInvoice,
  lineRows,
  lockInvoicing,
  refreshTotals,
  roundingStep,
  withoutInvoice,
} from "@/lib/billing/generate";
import { addDays, invoiceCode, parsePeriodParam, periodLabel } from "@/lib/billing/period";
import { coversPeriod, loadReadingSheet } from "@/lib/billing/sheet";
import { invalid, money, optionalText, read, requiredDate } from "@/lib/form-fields";
import { formValues } from "@/lib/forms";
import { generatePaymentRef, generatePublicToken } from "@/lib/payments/reference";
import { formatNumber, formatVnd } from "@/lib/money";
import { formatDate } from "@/lib/renters/normalize";
import { todayInVietnam } from "@/lib/time";
import type { FormState } from "./form-state";

/*
 * Billing actions. Every one re-checks the role and writes through tenantQuery (RLS);
 * ids from the browser are validated as UUIDs and only matched inside the workspace.
 */

const EDITORS = ["owner", "manager"] as const;
/** Reading meters is often a caretaker's job, so staff may record readings. */
const READERS = ["owner", "manager", "staff"] as const;

class UserError extends Error {}

const uuid = (v: unknown) => z.uuid().parse(v);

/* ------------------------------- readings ------------------------------- */

export async function saveReadings(propertyId: string, period: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const { session, workspace } = await requireRole(...READERS);
  const pid = uuid(propertyId);
  const p = parsePeriodParam(period.slice(0, 7));
  if (!p) return { error: "Kỳ không hợp lệ." };

  const result = await tenantQuery(async (tx) => {
    const sheet = await loadReadingSheet(tx, pid, p);
    const fieldErrors: Record<string, string> = {};
    const writes: { roomId: string; serviceId: string; previousValue: number; currentValue: number }[] = [];

    for (const row of sheet) {
      if (row.locked) continue; // already on an issued invoice
      const key = `${row.roomId}_${row.serviceId}`;
      const curRaw = String(formData.get(`cur_${key}`) ?? "").trim();
      if (!curRaw) continue;

      const current = parseMeterValue(curRaw);
      if (current === null) {
        fieldErrors[`cur_${key}`] = "Chỉ số không hợp lệ.";
        continue;
      }
      // The start of the period is the last reading on record; only the very first
      // reading of a room takes it from the form.
      let previous = row.lastValue;
      if (previous === null) {
        const prevRaw = String(formData.get(`prev_${key}`) ?? "").trim();
        previous = prevRaw ? parseMeterValue(prevRaw) : null;
        if (previous === null) {
          fieldErrors[`prev_${key}`] = prevRaw ? "Chỉ số không hợp lệ." : "Nhập chỉ số đầu.";
          continue;
        }
      }
      if (current < previous) {
        fieldErrors[`cur_${key}`] = `Nhỏ hơn chỉ số cũ (${formatNumber(previous)}).`;
        continue;
      }
      if (row.currentValue === current && row.previousValue === previous) continue; // unchanged
      writes.push({ roomId: row.roomId, serviceId: row.serviceId, previousValue: previous, currentValue: current });
    }

    if (Object.keys(fieldErrors).length) return { fieldErrors };

    for (const w of writes) {
      await tx
        .insert(meterReadings)
        .values({ tenantId: workspace.id, period: p, recordedBy: session.user.id, ...w })
        .onConflictDoUpdate({
          target: [meterReadings.roomId, meterReadings.serviceId, meterReadings.period],
          set: {
            previousValue: w.previousValue,
            currentValue: w.currentValue,
            recordedBy: session.user.id,
            recordedAt: new Date(),
            updatedAt: new Date(),
          },
        });
    }
    if (writes.length) {
      await audit(tx, {
        tenantId: workspace.id,
        actorUserId: session.user.id,
        action: "readings.save",
        entity: "property",
        entityId: pid,
        data: { period: p, count: writes.length },
      });
    }
    return { saved: writes.length };
  });

  if ("fieldErrors" in result) return { fieldErrors: result.fieldErrors, values: formValues(formData) };
  refresh();
  return {
    message: result.saved ? `Đã lưu ${result.saved} chỉ số kỳ ${periodLabel(p)}.` : "Chưa có chỉ số mới nào để lưu.",
  };
}

/* ------------------------------ generation ------------------------------ */

export type GenerateState = { created?: number; skipped?: string[]; error?: string; period?: string } | null;

/** Drafts an invoice for every contract that covers the period and has none yet. */
export async function generateInvoices(_prev: GenerateState, formData: FormData): Promise<GenerateState> {
  const { session, workspace } = await requireRole(...EDITORS);
  const period = parsePeriodParam(formData.get("period"));
  if (!period) return { error: "Chọn kỳ hóa đơn." };

  const outcome = await tenantQuery(async (tx) => {
    await lockInvoicing(tx, workspace.id);
    const step = await roundingStep(tx);

    const todo = await tx
      .select({ id: contracts.id, roomId: contracts.roomId, roomCode: rooms.code, propertyName: properties.name })
      .from(contracts)
      .innerJoin(rooms, eq(rooms.id, contracts.roomId))
      .innerJoin(properties, eq(properties.id, rooms.propertyId))
      .where(and(coversPeriod(period), withoutInvoice(period)))
      .orderBy(properties.name, rooms.code);

    let seq = await lastInvoiceSeq(tx, period);
    const skipped: string[] = [];
    let created = 0;

    for (const c of todo) {
      const computed = await computeContractInvoice(tx, c.id, period, step);
      if ("problem" in computed) {
        skipped.push(`${c.propertyName} · phòng ${c.roomCode}: ${computed.problem}`);
        continue;
      }
      seq += 1;
      const [inv] = await tx
        .insert(invoices)
        .values({
          tenantId: workspace.id,
          contractId: c.id,
          roomId: c.roomId,
          code: invoiceCode(period, seq),
          period,
          status: "draft",
          publicToken: generatePublicToken(),
          paymentRef: generatePaymentRef(),
        })
        .returning({ id: invoices.id });
      await tx.insert(invoiceLines).values(lineRows(workspace.id, inv.id, computed.lines));
      await refreshTotals(tx, inv.id);
      created += 1;
    }

    if (created) {
      await audit(tx, {
        tenantId: workspace.id,
        actorUserId: session.user.id,
        action: "invoices.generate",
        entity: "invoice",
        data: { period, created, skipped: skipped.length },
      });
    }
    return { created, skipped };
  });

  refresh();
  return { ...outcome, period };
}

async function lastInvoiceSeq(tx: Tx, period: string): Promise<number> {
  const prefix = invoiceCode(period, 0).slice(0, -4); // "HDN-202612-"
  const [{ max }] = await tx
    .select({ max: sql<number>`coalesce(max(nullif(split_part(${invoices.code}, '-', 3), '')::int), 0)` })
    .from(invoices)
    .where(like(invoices.code, `${prefix}%`));
  return Number(max);
}

/* -------------------------------- drafts -------------------------------- */

/** Runs `fn` on an invoice locked for update, after checking its status. */
async function onInvoice<T>(
  invoiceId: string,
  allowed: (typeof invoices.$inferSelect.status)[],
  fn: (tx: Tx, inv: typeof invoices.$inferSelect) => Promise<T>,
): Promise<T> {
  const id = uuid(invoiceId);
  return tenantQuery(async (tx) => {
    const [inv] = await tx.select().from(invoices).where(eq(invoices.id, id)).for("update");
    if (!inv) throw new UserError("Không tìm thấy hóa đơn này.");
    if (!allowed.includes(inv.status)) {
      throw new UserError(
        inv.status === "draft" ? "Hóa đơn chưa phát hành." : inv.status === "void" ? "Hóa đơn đã hủy." : "Hóa đơn đã phát hành, không sửa được nữa.",
      );
    }
    return fn(tx, inv);
  });
}

async function run(fn: () => Promise<FormState | void>, formData?: FormData): Promise<FormState> {
  try {
    const res = await fn();
    refresh();
    return res ?? null;
  } catch (err) {
    if (err instanceof UserError) return { error: err.message, values: formData ? formValues(formData) : undefined };
    throw err;
  }
}

/** Rebuilds the computed lines of a draft from current prices, terms and readings. */
export async function recalculateInvoice(invoiceId: string): Promise<FormState> {
  const { session, workspace } = await requireRole(...EDITORS);
  return run(() =>
    onInvoice(invoiceId, ["draft"], async (tx, inv) => {
      const computed = await computeContractInvoice(tx, inv.contractId, inv.period, await roundingStep(tx), inv.id);
      if ("problem" in computed) throw new UserError(`Không tính lại được: ${computed.problem}.`);

      // Keep the lines added by hand, and put the computed ones first.
      const computedBefore = await tx
        .select({ id: invoiceLines.id })
        .from(invoiceLines)
        .where(and(eq(invoiceLines.invoiceId, inv.id), sql`coalesce(${invoiceLines.meta} ->> 'manual', '') <> 'true'`));
      if (computedBefore.length) {
        await tx.delete(invoiceLines).where(inArray(invoiceLines.id, computedBefore.map((l) => l.id)));
      }
      await tx.insert(invoiceLines).values(lineRows(workspace.id, inv.id, computed.lines));
      await tx
        .update(invoiceLines)
        .set({ sortOrder: sql`${invoiceLines.sortOrder} + 100` })
        .where(and(eq(invoiceLines.invoiceId, inv.id), sql`${invoiceLines.meta} ->> 'manual' = 'true'`));
      const total = await refreshTotals(tx, inv.id);
      if (total < 0) throw new UserError("Tổng hóa đơn bị âm. Bớt khoản giảm trừ.");
      await audit(tx, { tenantId: workspace.id, actorUserId: session.user.id, action: "invoice.recalculate", entity: "invoice", entityId: inv.id });
      return { message: "Đã tính lại theo giá, hợp đồng và chỉ số hiện tại." };
    }),
  );
}

const lineSchema = z.object({
  direction: z.enum(["charge", "discount"], { error: "Chọn loại khoản." }),
  description: z.string().trim().min(2, "Ghi nội dung khoản này.").max(120, "Tối đa 120 ký tự."),
  amount: money("Số tiền").refine((n) => n > 0, "Số tiền phải lớn hơn 0."),
});

export async function addInvoiceLine(invoiceId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const { session, workspace } = await requireRole(...EDITORS);
  const parsed = lineSchema.safeParse(read(formData, ["direction", "description", "amount"]));
  if (!parsed.success) return invalid(parsed.error, formData);
  const { direction, description, amount } = parsed.data;

  return run(
    () =>
      onInvoice(invoiceId, ["draft"], async (tx, inv) => {
        const signed = direction === "discount" ? -amount : amount;
        await tx.insert(invoiceLines).values({
          tenantId: workspace.id,
          invoiceId: inv.id,
          kind: direction === "discount" ? "discount" : "adjustment",
          description,
          quantity: 1,
          unitPrice: signed,
          amount: signed,
          sortOrder: 200,
          meta: MANUAL,
        });
        const total = await refreshTotals(tx, inv.id);
        if (total < 0) throw new UserError("Giảm trừ lớn hơn tổng hóa đơn.");
        await audit(tx, {
          tenantId: workspace.id,
          actorUserId: session.user.id,
          action: "invoice.add_line",
          entity: "invoice",
          entityId: inv.id,
          data: { description, amount: signed },
        });
        return { message: direction === "discount" ? "Đã thêm khoản giảm trừ." : "Đã thêm khoản thu." };
      }),
    formData,
  );
}

export async function removeInvoiceLine(invoiceId: string, formData: FormData): Promise<void> {
  const { session, workspace } = await requireRole(...EDITORS);
  const lineId = uuid(formData.get("lineId"));
  await run(() =>
    onInvoice(invoiceId, ["draft"], async (tx, inv) => {
      const removed = await tx
        .delete(invoiceLines)
        .where(and(eq(invoiceLines.id, lineId), eq(invoiceLines.invoiceId, inv.id), sql`${invoiceLines.meta} ->> 'manual' = 'true'`))
        .returning({ id: invoiceLines.id });
      if (!removed.length) return;
      const total = await refreshTotals(tx, inv.id);
      if (total < 0) throw new UserError("Tổng hóa đơn bị âm.");
      await audit(tx, { tenantId: workspace.id, actorUserId: session.user.id, action: "invoice.remove_line", entity: "invoice", entityId: inv.id });
    }),
  );
}

export async function deleteDraft(invoiceId: string): Promise<FormState> {
  const { session, workspace } = await requireRole(...EDITORS);
  let period = "";
  const res = await run(() =>
    onInvoice(invoiceId, ["draft"], async (tx, inv) => {
      period = inv.period;
      await tx.delete(invoices).where(eq(invoices.id, inv.id));
      await audit(tx, {
        tenantId: workspace.id,
        actorUserId: session.user.id,
        action: "invoice.delete_draft",
        entity: "invoice",
        entityId: inv.id,
        data: { code: inv.code },
      });
    }),
  );
  if (res?.error) return res;
  redirect(`/app/invoices?period=${period.slice(0, 7)}`);
}

/* -------------------------------- issuing ------------------------------- */

async function issueOne(tx: Tx, inv: typeof invoices.$inferSelect, today: string) {
  if (inv.total <= 0) throw new UserError(`Hóa đơn ${inv.code} chưa có khoản nào cần thu.`);
  const [prop] = await tx
    .select({ dueDays: properties.paymentDueDays })
    .from(rooms)
    .innerJoin(properties, eq(properties.id, rooms.propertyId))
    .where(eq(rooms.id, inv.roomId));
  await tx
    .update(invoices)
    .set({ status: "issued", issueDate: today, dueDate: addDays(today, prop?.dueDays ?? 5), issuedAt: new Date() })
    .where(eq(invoices.id, inv.id));
}

export async function issueInvoice(invoiceId: string): Promise<FormState> {
  const { session, workspace } = await requireRole(...EDITORS);
  return run(() =>
    onInvoice(invoiceId, ["draft"], async (tx, inv) => {
      await issueOne(tx, inv, todayInVietnam());
      await audit(tx, { tenantId: workspace.id, actorUserId: session.user.id, action: "invoice.issue", entity: "invoice", entityId: inv.id });
      return { message: "Đã phát hành hóa đơn." };
    }),
  );
}

export async function issueAllDrafts(period: string): Promise<FormState> {
  const { session, workspace } = await requireRole(...EDITORS);
  const p = parsePeriodParam(period.slice(0, 7));
  if (!p) return { error: "Kỳ không hợp lệ." };
  return run(() =>
    tenantQuery(async (tx) => {
      const drafts = await tx
        .select()
        .from(invoices)
        .where(and(eq(invoices.period, p), eq(invoices.status, "draft"), sql`${invoices.total} > 0`))
        .for("update");
      const today = todayInVietnam();
      for (const inv of drafts) await issueOne(tx, inv, today);
      if (drafts.length) {
        await audit(tx, {
          tenantId: workspace.id,
          actorUserId: session.user.id,
          action: "invoices.issue_all",
          entity: "invoice",
          data: { period: p, count: drafts.length },
        });
      }
      return { message: drafts.length ? `Đã phát hành ${drafts.length} hóa đơn.` : "Không có hóa đơn nháp nào để phát hành." };
    }),
  );
}

export async function voidInvoice(invoiceId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const { session, workspace } = await requireRole(...EDITORS);
  const reason = optionalText(200).safeParse(read(formData, ["reason"]).reason);
  if (!reason.success || !reason.data) return { fieldErrors: { reason: "Ghi lý do hủy." }, values: formValues(formData) };

  return run(
    () =>
      onInvoice(invoiceId, ["issued", "partially_paid", "paid"], async (tx, inv) => {
        if (inv.paidAmount > 0) throw new UserError("Hóa đơn đã có tiền thu. Xóa các khoản thu trước khi hủy.");
        const note = [inv.note, `Hủy ${formatDate(todayInVietnam())}: ${reason.data}`].filter(Boolean).join("\n");
        await tx.update(invoices).set({ status: "void", voidedAt: new Date(), note }).where(eq(invoices.id, inv.id));
        await audit(tx, {
          tenantId: workspace.id,
          actorUserId: session.user.id,
          action: "invoice.void",
          entity: "invoice",
          entityId: inv.id,
          data: { reason: reason.data },
        });
        return { message: "Đã hủy hóa đơn. Có thể tạo lại hóa đơn kỳ này." };
      }),
    formData,
  );
}

/* ------------------------------- payments ------------------------------- */

const paymentSchema = z.object({
  amount: money("Số tiền").refine((n) => n > 0, "Số tiền phải lớn hơn 0."),
  method: z.enum(["cash", "bank_transfer", "other"], { error: "Chọn hình thức." }),
  paidOn: requiredDate("Ngày thu"),
  note: optionalText(200),
});

/** Paid amount and status always follow the allocations, never a running total. */
async function syncPaid(tx: Tx, invoiceId: string) {
  const [{ paid }] = await tx
    .select({ paid: sql<number>`coalesce(sum(${paymentAllocations.amount}), 0)`.mapWith(Number) })
    .from(paymentAllocations)
    .where(eq(paymentAllocations.invoiceId, invoiceId));
  const [inv] = await tx.select({ total: invoices.total }).from(invoices).where(eq(invoices.id, invoiceId));
  const status = paid <= 0 ? "issued" : paid >= inv.total ? "paid" : "partially_paid";
  await tx.update(invoices).set({ paidAmount: paid, status }).where(eq(invoices.id, invoiceId));
  return { paid, status };
}

export async function recordPayment(invoiceId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const { session, workspace } = await requireRole(...EDITORS);
  const parsed = paymentSchema.safeParse(read(formData, ["amount", "method", "paidOn", "note"]));
  if (!parsed.success) return invalid(parsed.error, formData);
  const { amount, method, paidOn, note } = parsed.data;
  if (paidOn > todayInVietnam()) return { fieldErrors: { paidOn: "Ngày thu không được ở tương lai." }, values: formValues(formData) };

  return run(
    () =>
      onInvoice(invoiceId, ["issued", "partially_paid"], async (tx, inv) => {
        const owed = inv.total - inv.paidAmount;
        if (amount > owed) throw new UserError(`Số tiền lớn hơn số còn nợ (${formatVnd(owed)}).`);
        const [p] = await tx
          .insert(payments)
          .values({
            tenantId: workspace.id,
            method,
            amount,
            // Noon in Vietnam, so the date never shifts when shown in another timezone.
            paidAt: new Date(`${paidOn}T12:00:00+07:00`),
            status: "matched",
            recordedBy: session.user.id,
            note,
          })
          .returning({ id: payments.id });
        await tx.insert(paymentAllocations).values({ tenantId: workspace.id, paymentId: p.id, invoiceId: inv.id, amount });
        const { status } = await syncPaid(tx, inv.id);
        await audit(tx, {
          tenantId: workspace.id,
          actorUserId: session.user.id,
          action: "payment.record",
          entity: "invoice",
          entityId: inv.id,
          data: { paymentId: p.id, amount, method },
        });
        return { message: status === "paid" ? "Đã thu đủ hóa đơn." : `Đã ghi nhận ${formatVnd(amount)}. Còn nợ ${formatVnd(owed - amount)}.` };
      }),
    formData,
  );
}

/** Undo a payment recorded by mistake. */
export async function deletePayment(invoiceId: string, formData: FormData): Promise<void> {
  const { session, workspace } = await requireRole(...EDITORS);
  const paymentId = uuid(formData.get("paymentId"));
  await run(() =>
    onInvoice(invoiceId, ["issued", "partially_paid", "paid"], async (tx, inv) => {
      const [alloc] = await tx
        .select({ amount: paymentAllocations.amount })
        .from(paymentAllocations)
        .where(and(eq(paymentAllocations.paymentId, paymentId), eq(paymentAllocations.invoiceId, inv.id)));
      if (!alloc) return;
      // Manual payments are recorded for a single invoice; deleting the payment removes its allocation.
      await tx.delete(payments).where(and(eq(payments.id, paymentId), sql`${payments.providerTxnId} is null`));
      await syncPaid(tx, inv.id);
      await audit(tx, {
        tenantId: workspace.id,
        actorUserId: session.user.id,
        action: "payment.delete",
        entity: "invoice",
        entityId: inv.id,
        data: { paymentId, amount: alloc.amount },
      });
    }),
  );
}
