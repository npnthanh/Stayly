import "server-only";
import { and, desc, eq, inArray, ne } from "drizzle-orm";
import { adminDb, withTenant } from "@/db";
import {
  contractMembers,
  contracts,
  invoices,
  paymentAllocations,
  payments,
  properties,
  renters,
  rooms,
  tenants,
} from "@/db/schema";

/** Same shape as invoice tokens: 18 random bytes, base64url. */
const TOKEN_RE = /^[A-Za-z0-9_-]{24}$/;

/**
 * The renter's page for one contract, looked up by its unguessable token.
 *
 * As with public invoices, the owner connection (no RLS) only turns the token into
 * its workspace; everything shown is read through withTenant. The page gets the
 * primary renter's name and nothing else personal: no phone, ID number, deposit or
 * landlord notes. Draft and void invoices are left out.
 */
export async function getRenterPortal(token: string) {
  if (!TOKEN_RE.test(token)) return null;

  const [ref] = await adminDb
    .select({ id: contracts.id, tenantId: contracts.tenantId })
    .from(contracts)
    .where(and(eq(contracts.portalToken, token), ne(contracts.status, "draft")))
    .limit(1);
  if (!ref) return null;

  return withTenant({ tenantId: ref.tenantId }, async (tx) => {
    const [row] = await tx
      .select({
        code: contracts.code,
        status: contracts.status,
        startDate: contracts.startDate,
        endDate: contracts.endDate,
        moveOutDate: contracts.moveOutDate,
        rentAmount: contracts.rentAmount,
        roomCode: rooms.code,
        propertyName: properties.name,
        propertyAddress: properties.address,
        workspaceName: tenants.name,
      })
      .from(contracts)
      .innerJoin(rooms, eq(rooms.id, contracts.roomId))
      .innerJoin(properties, eq(properties.id, rooms.propertyId))
      .innerJoin(tenants, eq(tenants.id, contracts.tenantId))
      .where(eq(contracts.id, ref.id));
    if (!row) return null;

    const [[renter], invoiceRows, paymentRows] = await Promise.all([
      tx
        .select({ fullName: renters.fullName })
        .from(contractMembers)
        .innerJoin(renters, eq(renters.id, contractMembers.renterId))
        .where(and(eq(contractMembers.contractId, ref.id), eq(contractMembers.isPrimary, true)))
        .limit(1),
      tx
        .select({
          code: invoices.code,
          period: invoices.period,
          status: invoices.status,
          dueDate: invoices.dueDate,
          total: invoices.total,
          paidAmount: invoices.paidAmount,
          publicToken: invoices.publicToken,
        })
        .from(invoices)
        .where(and(eq(invoices.contractId, ref.id), inArray(invoices.status, ["issued", "partially_paid", "paid"])))
        .orderBy(desc(invoices.period), desc(invoices.createdAt)),
      tx
        .select({
          id: paymentAllocations.id,
          paidAt: payments.paidAt,
          method: payments.method,
          amount: paymentAllocations.amount,
          invoicePeriod: invoices.period,
        })
        .from(paymentAllocations)
        .innerJoin(payments, eq(payments.id, paymentAllocations.paymentId))
        .innerJoin(invoices, eq(invoices.id, paymentAllocations.invoiceId))
        .where(and(eq(invoices.contractId, ref.id), ne(invoices.status, "void")))
        .orderBy(desc(payments.paidAt))
        .limit(50),
    ]);

    return { contract: row, renterName: renter?.fullName ?? null, invoices: invoiceRows, payments: paymentRows };
  });
}
