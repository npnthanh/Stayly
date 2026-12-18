import "server-only";
import { and, asc, eq, inArray, sql } from "drizzle-orm";
import type { Tx } from "@/db";
import { invoices, paymentAllocations, payments } from "@/db/schema";

/** Recomputes an invoice's paid amount and status from its allocations. */
export async function syncPaid(tx: Tx, invoiceId: string) {
  const [{ paid }] = await tx
    .select({ paid: sql<number>`coalesce(sum(${paymentAllocations.amount}), 0)`.mapWith(Number) })
    .from(paymentAllocations)
    .where(eq(paymentAllocations.invoiceId, invoiceId));
  const [inv] = await tx.select({ total: invoices.total }).from(invoices).where(eq(invoices.id, invoiceId));
  const status = paid <= 0 ? "issued" : paid >= inv.total ? "paid" : "partially_paid";
  await tx.update(invoices).set({ paidAmount: paid, status }).where(eq(invoices.id, invoiceId));
  return { paid, status };
}

/** How much of a payment is already allocated to invoices. */
export async function allocatedOf(tx: Tx, paymentId: string): Promise<number> {
  const [{ sum }] = await tx
    .select({ sum: sql<number>`coalesce(sum(${paymentAllocations.amount}), 0)`.mapWith(Number) })
    .from(paymentAllocations)
    .where(eq(paymentAllocations.paymentId, paymentId));
  return sum;
}

/**
 * Sets a bank payment's status from what is allocated. "ignored" (the landlord said the
 * rest is not rent) sticks until the payment is fully allocated.
 */
export async function syncPaymentStatus(tx: Tx, paymentId: string) {
  const [p] = await tx.select({ amount: payments.amount, status: payments.status }).from(payments).where(eq(payments.id, paymentId));
  if (!p) return;
  const allocated = await allocatedOf(tx, paymentId);
  const status =
    allocated >= p.amount ? "matched" : p.status === "ignored" ? "ignored" : allocated > 0 ? "partially_matched" : "unmatched";
  await tx.update(payments).set({ status }).where(eq(payments.id, paymentId));
  return { allocated, status };
}

/**
 * Applies up to `amount` of a payment to invoices, oldest period first, never more than
 * each invoice still owes. Invoices are locked for update. Returns the amount applied.
 */
export async function allocate(tx: Tx, opts: { tenantId: string; paymentId: string; amount: number; invoiceIds: string[] }) {
  if (!opts.invoiceIds.length || opts.amount <= 0) return 0;
  const open = await tx
    .select({ id: invoices.id, total: invoices.total, paidAmount: invoices.paidAmount })
    .from(invoices)
    .where(and(inArray(invoices.id, opts.invoiceIds), inArray(invoices.status, ["issued", "partially_paid"])))
    .orderBy(asc(invoices.period), asc(invoices.code))
    .for("update");

  let left = opts.amount;
  for (const inv of open) {
    const take = Math.min(left, inv.total - inv.paidAmount);
    if (take <= 0) continue;
    await tx
      .insert(paymentAllocations)
      .values({ tenantId: opts.tenantId, paymentId: opts.paymentId, invoiceId: inv.id, amount: take })
      .onConflictDoUpdate({
        target: [paymentAllocations.paymentId, paymentAllocations.invoiceId],
        set: { amount: sql`${paymentAllocations.amount} + ${take}` },
      });
    await syncPaid(tx, inv.id);
    left -= take;
    if (!left) break;
  }
  return opts.amount - left;
}
