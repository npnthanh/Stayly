import "server-only";
import { and, eq, inArray, ne, notInArray, sql } from "drizzle-orm";
import type { Tx } from "@/db/client";
import { contractServices, contracts, invoiceLines, invoices, meterReadings, services, tenants } from "@/db/schema";
import { buildInvoiceInput } from "./build";
import { calculateInvoice, type InvoiceLine } from "./calc";

/** Serializes invoice creation inside one workspace, so codes and "one per period" never race. */
export async function lockInvoicing(tx: Tx, tenantId: string) {
  await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${"invoicing:" + tenantId}, 0))`);
}

export async function roundingStep(tx: Tx): Promise<number> {
  const [t] = await tx.select({ settings: tenants.settings }).from(tenants).limit(1);
  const step = t?.settings?.invoiceRoundingStep;
  return typeof step === "number" && step >= 1 ? Math.floor(step) : 1;
}

export type Computed = { lines: InvoiceLine[] } | { problem: string };

/**
 * The invoice lines one contract owes for one period, from its current terms, services,
 * prices and the meter readings of its room. `invoiceId` is the draft being recalculated,
 * so its own use of a reading does not count as "used by another invoice".
 */
export async function computeContractInvoice(
  tx: Tx,
  contractId: string,
  period: string,
  step: number,
  invoiceId?: string,
): Promise<Computed> {
  const [c] = await tx.select().from(contracts).where(eq(contracts.id, contractId));
  if (!c) return { problem: "Không tìm thấy hợp đồng." };

  const svc = await tx
    .select({
      serviceId: services.id,
      name: services.name,
      calcMethod: services.calcMethod,
      unitName: services.unitName,
      unitPrice: services.unitPrice,
      unitPriceOverride: contractServices.unitPriceOverride,
      tiers: services.tiers,
      quantity: contractServices.quantity,
      sortOrder: services.sortOrder,
    })
    .from(contractServices)
    .innerJoin(services, eq(services.id, contractServices.serviceId))
    .where(eq(contractServices.contractId, contractId))
    .orderBy(services.sortOrder, services.name);

  const readings = await tx
    .select({
      id: meterReadings.id,
      serviceId: meterReadings.serviceId,
      previousValue: meterReadings.previousValue,
      currentValue: meterReadings.currentValue,
    })
    .from(meterReadings)
    .where(and(eq(meterReadings.roomId, c.roomId), eq(meterReadings.period, period)));

  // When a room changes hands mid-month, its meter reading belongs to whichever
  // invoice used it first; billing it twice would charge the same kWh to two people.
  if (readings.length) {
    const used = await tx
      .select({ id: invoiceLines.meterReadingId })
      .from(invoiceLines)
      .innerJoin(invoices, eq(invoices.id, invoiceLines.invoiceId))
      .where(
        and(
          inArray(
            invoiceLines.meterReadingId,
            readings.map((r) => r.id),
          ),
          ne(invoices.status, "void"),
          ne(invoices.contractId, contractId),
          invoiceId ? ne(invoices.id, invoiceId) : undefined,
        ),
      )
      .limit(1);
    if (used.length) return { problem: "chỉ số điện nước kỳ này đã tính cho hợp đồng khác của phòng" };
  }

  const built = buildInvoiceInput({
    period,
    contract: { rentAmount: c.rentAmount, startDate: c.startDate, moveOutDate: c.moveOutDate, occupants: c.occupants },
    services: svc,
    readings,
    roundingStep: step,
  });
  if ("missing" in built) return { problem: `chưa chốt số ${built.missing.join(", ").toLowerCase()}` };

  try {
    const result = calculateInvoice(built.input);
    if (!result.lines.length) return { problem: "hợp đồng không có ngày nào trong kỳ" };
    return { lines: result.lines };
  } catch (err) {
    return { problem: err instanceof Error ? err.message : "không tính được hóa đơn" };
  }
}

/** Lines the landlord added by hand survive a recalculation. */
export const MANUAL = { manual: true } as const;

/** Recomputes subtotal, discount and total from the lines. */
export async function refreshTotals(tx: Tx, invoiceId: string) {
  const lines = await tx.select({ amount: invoiceLines.amount }).from(invoiceLines).where(eq(invoiceLines.invoiceId, invoiceId));
  const subtotal = lines.filter((l) => l.amount > 0).reduce((s, l) => s + l.amount, 0);
  const discount = -lines.filter((l) => l.amount < 0).reduce((s, l) => s + l.amount, 0);
  const total = subtotal - discount;
  await tx.update(invoices).set({ subtotal, discount, total }).where(eq(invoices.id, invoiceId));
  return total;
}

export function lineRows(tenantId: string, invoiceId: string, lines: InvoiceLine[], startAt = 0) {
  return lines.map((l, i) => ({
    tenantId,
    invoiceId,
    kind: l.kind,
    serviceId: l.serviceId ?? null,
    meterReadingId: l.meterReadingId ?? null,
    description: l.description,
    quantity: l.quantity,
    unitPrice: l.unitPrice,
    amount: l.amount,
    sortOrder: startAt + i,
    meta: l.meta ?? null,
  }));
}

/** Contracts covering the period that do not yet have a live invoice for it. */
export function withoutInvoice(period: string) {
  return notInArray(
    contracts.id,
    sql`(select ${invoices.contractId} from ${invoices} where ${invoices.period} = ${period} and ${invoices.status} <> 'void')`,
  );
}
