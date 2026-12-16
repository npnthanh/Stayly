import "server-only";
import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { adminDb, withTenant } from "@/db";
import { bankAccounts, contractMembers, invoiceLines, invoices, properties, renters, rooms, tenants } from "@/db/schema";

/** generatePublicToken(): 18 random bytes, base64url. */
const TOKEN_RE = /^[A-Za-z0-9_-]{24}$/;

/**
 * Invoice for the public page, looked up by its unguessable token.
 *
 * The owner connection (no RLS) is used for one thing only: turning the token into
 * its workspace. Everything shown is then read through withTenant, under the same
 * row-level security as the app. Drafts are never shown; nothing about the renter
 * beyond their name leaves the database (no phone, no ID number, no contract terms).
 */
export async function getPublicInvoice(token: string) {
  if (!TOKEN_RE.test(token)) return null;

  const [ref] = await adminDb
    .select({ id: invoices.id, tenantId: invoices.tenantId })
    .from(invoices)
    .where(and(eq(invoices.publicToken, token), inArray(invoices.status, ["issued", "partially_paid", "paid", "void"])))
    .limit(1);
  if (!ref) return null;

  return withTenant({ tenantId: ref.tenantId }, async (tx) => {
    const [row] = await tx
      .select({
        code: invoices.code,
        period: invoices.period,
        status: invoices.status,
        issueDate: invoices.issueDate,
        dueDate: invoices.dueDate,
        total: invoices.total,
        paidAmount: invoices.paidAmount,
        paymentRef: invoices.paymentRef,
        contractId: invoices.contractId,
        roomCode: rooms.code,
        propertyName: properties.name,
        propertyAddress: properties.address,
        workspaceName: tenants.name,
      })
      .from(invoices)
      .innerJoin(rooms, eq(rooms.id, invoices.roomId))
      .innerJoin(properties, eq(properties.id, rooms.propertyId))
      .innerJoin(tenants, eq(tenants.id, invoices.tenantId))
      .where(eq(invoices.id, ref.id));
    if (!row) return null;

    const [lines, [renter], [bank]] = await Promise.all([
      tx
        .select({
          id: invoiceLines.id,
          description: invoiceLines.description,
          quantity: invoiceLines.quantity,
          unitPrice: invoiceLines.unitPrice,
          amount: invoiceLines.amount,
        })
        .from(invoiceLines)
        .where(eq(invoiceLines.invoiceId, ref.id))
        .orderBy(asc(invoiceLines.sortOrder), asc(invoiceLines.createdAt)),
      tx
        .select({ fullName: renters.fullName })
        .from(contractMembers)
        .innerJoin(renters, eq(renters.id, contractMembers.renterId))
        .where(and(eq(contractMembers.contractId, row.contractId), eq(contractMembers.isPrimary, true)))
        .limit(1),
      tx
        .select({
          bankBin: bankAccounts.bankBin,
          bankName: bankAccounts.bankName,
          accountNumber: bankAccounts.accountNumber,
          accountName: bankAccounts.accountName,
        })
        .from(bankAccounts)
        .where(eq(bankAccounts.isActive, true))
        .orderBy(desc(bankAccounts.isDefault), asc(bankAccounts.createdAt))
        .limit(1),
    ]);

    // Only what the page shows leaves this function.
    const invoice = {
      code: row.code,
      period: row.period,
      status: row.status,
      issueDate: row.issueDate,
      dueDate: row.dueDate,
      total: row.total,
      paidAmount: row.paidAmount,
      paymentRef: row.paymentRef,
      roomCode: row.roomCode,
      propertyName: row.propertyName,
      propertyAddress: row.propertyAddress,
      workspaceName: row.workspaceName,
    };
    return { invoice, lines, renterName: renter?.fullName ?? null, bank: bank ?? null };
  });
}
