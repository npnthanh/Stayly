import "server-only";
import { and, asc, desc, eq, inArray, isNotNull, sql } from "drizzle-orm";
import { contractMembers, contracts, invoices, paymentAllocations, payments, properties, renters, rooms } from "@/db/schema";
import { tenantQuery } from "@/lib/auth/dal";
import { UNPAID_STATUSES } from "@/lib/billing/labels";

// Drizzle drops the table name from columns in a single-table query, so a correlated
// subquery must name the outer column itself.
const PAYMENT_ID = sql.raw(`"payments"."id"`);

export const REVIEW_STATUSES = ["unmatched", "partially_matched"] as const;

/** Bank transfers received through SePay, newest first; "review" = money not yet placed. */
export function listBankPayments(view: "review" | "all") {
  return tenantQuery(async (tx) => {
    const rows = await tx
      .select({
        id: payments.id,
        amount: payments.amount,
        paidAt: payments.paidAt,
        content: payments.content,
        note: payments.note,
        status: payments.status,
        allocated: sql<number>`coalesce((select sum(${paymentAllocations.amount}) from ${paymentAllocations} where ${paymentAllocations.paymentId} = ${PAYMENT_ID}), 0)`.mapWith(Number),
      })
      .from(payments)
      .where(and(isNotNull(payments.providerTxnId), view === "review" ? inArray(payments.status, [...REVIEW_STATUSES]) : undefined))
      .orderBy(desc(payments.paidAt))
      .limit(200);

    const ids = rows.map((r) => r.id);
    const allocations = ids.length
      ? await tx
          .select({ paymentId: paymentAllocations.paymentId, invoiceId: invoices.id, code: invoices.code, amount: paymentAllocations.amount })
          .from(paymentAllocations)
          .innerJoin(invoices, eq(invoices.id, paymentAllocations.invoiceId))
          .where(inArray(paymentAllocations.paymentId, ids))
      : [];
    return rows.map((r) => ({ ...r, invoices: allocations.filter((a) => a.paymentId === r.id) }));
  });
}

export function countBankPaymentsToReview() {
  return tenantQuery(async (tx) => {
    const [{ n }] = await tx
      .select({ n: sql<number>`count(*)`.mapWith(Number) })
      .from(payments)
      .where(and(isNotNull(payments.providerTxnId), inArray(payments.status, [...REVIEW_STATUSES])));
    return n;
  });
}

/** Unpaid issued invoices to pick from when placing a transfer by hand. */
export function openInvoiceOptions() {
  return tenantQuery((tx) =>
    tx
      .select({
        id: invoices.id,
        code: invoices.code,
        period: invoices.period,
        roomCode: rooms.code,
        propertyName: properties.name,
        renterName: renters.fullName,
        owed: sql<number>`${invoices.total} - ${invoices.paidAmount}`.mapWith(Number),
      })
      .from(invoices)
      .innerJoin(rooms, eq(rooms.id, invoices.roomId))
      .innerJoin(properties, eq(properties.id, rooms.propertyId))
      .innerJoin(contracts, eq(contracts.id, invoices.contractId))
      .leftJoin(contractMembers, and(eq(contractMembers.contractId, contracts.id), eq(contractMembers.isPrimary, true)))
      .leftJoin(renters, eq(renters.id, contractMembers.renterId))
      .where(inArray(invoices.status, [...UNPAID_STATUSES]))
      .orderBy(asc(properties.name), asc(rooms.code), asc(invoices.period)),
  );
}
