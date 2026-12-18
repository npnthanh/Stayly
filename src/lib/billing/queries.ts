import "server-only";
import { and, asc, desc, eq, inArray, ne, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { notFound } from "next/navigation";
import {
  bankAccounts,
  contractMembers,
  contracts,
  invoiceLines,
  invoices,
  paymentAllocations,
  payments,
  properties,
  renters,
  rooms,
  tenants,
} from "@/db/schema";
import { tenantQuery } from "@/lib/auth/dal";
import { parseId } from "@/lib/properties/queries";
import { lastAutoRun } from "./auto";
import { UNPAID_STATUSES } from "./labels";
import { loadReadingSheet } from "./sheet";

const primaryMember = alias(contractMembers, "primary_member");
const primaryRenter = alias(renters, "primary_renter");

export function readingSheet(propertyId: string, period: string) {
  return tenantQuery((tx) => loadReadingSheet(tx, propertyId, period));
}

export type InvoiceView = "period" | "debt";

/** Invoices of one period, or every unpaid invoice ("debt") whatever its period. */
export function listInvoices(view: InvoiceView, period: string) {
  const where =
    view === "debt" ? inArray(invoices.status, [...UNPAID_STATUSES]) : eq(invoices.period, period);
  return tenantQuery((tx) =>
    tx
      .select({
        id: invoices.id,
        code: invoices.code,
        period: invoices.period,
        status: invoices.status,
        total: invoices.total,
        paidAmount: invoices.paidAmount,
        dueDate: invoices.dueDate,
        roomCode: rooms.code,
        propertyName: properties.name,
        renterName: primaryRenter.fullName,
        renterPhone: primaryRenter.phone,
      })
      .from(invoices)
      .innerJoin(rooms, eq(rooms.id, invoices.roomId))
      .innerJoin(properties, eq(properties.id, rooms.propertyId))
      .leftJoin(primaryMember, and(eq(primaryMember.contractId, invoices.contractId), eq(primaryMember.isPrimary, true)))
      .leftJoin(primaryRenter, eq(primaryRenter.id, primaryMember.renterId))
      .where(where)
      .orderBy(
        ...(view === "debt" ? [asc(invoices.dueDate), asc(invoices.period)] : []),
        asc(properties.name),
        asc(rooms.code),
      ),
  );
}

/** Money still owed across the workspace (issued and partly paid invoices). */
export function debtSummary() {
  return tenantQuery(async (tx) => {
    const [row] = await tx
      .select({
        owed: sql<number>`coalesce(sum(${invoices.total} - ${invoices.paidAmount}), 0)`.mapWith(Number),
        count: sql<number>`count(*)`.mapWith(Number),
      })
      .from(invoices)
      .where(inArray(invoices.status, [...UNPAID_STATUSES]));
    return row;
  });
}

export async function getInvoice(id: string) {
  const invoiceId = parseId(id);
  return tenantQuery(async (tx) => {
    const [row] = await tx
      .select({
        invoice: invoices,
        roomCode: rooms.code,
        propertyId: properties.id,
        propertyName: properties.name,
        propertyAddress: properties.address,
        contractCode: contracts.code,
        renterName: primaryRenter.fullName,
        renterPhone: primaryRenter.phone,
      })
      .from(invoices)
      .innerJoin(rooms, eq(rooms.id, invoices.roomId))
      .innerJoin(properties, eq(properties.id, rooms.propertyId))
      .innerJoin(contracts, eq(contracts.id, invoices.contractId))
      .leftJoin(primaryMember, and(eq(primaryMember.contractId, invoices.contractId), eq(primaryMember.isPrimary, true)))
      .leftJoin(primaryRenter, eq(primaryRenter.id, primaryMember.renterId))
      .where(eq(invoices.id, invoiceId))
      .limit(1);
    if (!row) notFound();

    const [lines, paid, earlier] = await Promise.all([
      tx
        .select()
        .from(invoiceLines)
        .where(eq(invoiceLines.invoiceId, invoiceId))
        .orderBy(asc(invoiceLines.sortOrder), asc(invoiceLines.createdAt)),
      tx
        .select({
          id: payments.id,
          method: payments.method,
          paidAt: payments.paidAt,
          amount: paymentAllocations.amount,
          note: payments.note,
          bank: sql<boolean>`${payments.providerTxnId} is not null`,
        })
        .from(paymentAllocations)
        .innerJoin(payments, eq(payments.id, paymentAllocations.paymentId))
        .where(eq(paymentAllocations.invoiceId, invoiceId))
        .orderBy(asc(payments.paidAt)),
      // Other unpaid invoices of the same contract, shown so the landlord collects them together.
      tx
        .select({ id: invoices.id, code: invoices.code, period: invoices.period, owed: sql<number>`${invoices.total} - ${invoices.paidAmount}`.mapWith(Number) })
        .from(invoices)
        .where(
          and(
            eq(invoices.contractId, row.invoice.contractId),
            ne(invoices.id, invoiceId),
            inArray(invoices.status, [...UNPAID_STATUSES]),
          ),
        )
        .orderBy(asc(invoices.period)),
    ]);
    return { ...row, lines, payments: paid, otherUnpaid: earlier };
  });
}

export function contractInvoices(contractId: string) {
  return tenantQuery((tx) =>
    tx
      .select({
        id: invoices.id,
        code: invoices.code,
        period: invoices.period,
        status: invoices.status,
        total: invoices.total,
        paidAmount: invoices.paidAmount,
      })
      .from(invoices)
      .where(eq(invoices.contractId, contractId))
      .orderBy(desc(invoices.period), desc(invoices.createdAt)),
  );
}

export function hasBankAccount() {
  return tenantQuery(async (tx) => {
    const [row] = await tx.select({ id: bankAccounts.id }).from(bankAccounts).where(eq(bankAccounts.isActive, true)).limit(1);
    return Boolean(row);
  });
}

/** Properties for the pickers. */
export function propertyOptions() {
  return tenantQuery((tx) =>
    tx.select({ id: properties.id, name: properties.name }).from(properties).orderBy(asc(properties.name)),
  );
}

/** Whether the monthly job is on for this workspace, and what it did for the period. */
export async function autoInvoiceStatus(period: string) {
  return tenantQuery(async (tx) => {
    const [t] = await tx.select({ settings: tenants.settings }).from(tenants).limit(1);
    const mode = t?.settings?.autoInvoice ?? "off";
    return { mode, last: mode === "off" ? null : await lastAutoRun(tx, period) };
  });
}
