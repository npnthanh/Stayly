import "server-only";
import { and, asc, desc, eq, gte, inArray, isNull, lt, lte, notInArray, or } from "drizzle-orm";
import type { Tx } from "@/db/client";
import { contractServices, contracts, invoiceLines, invoices, meterReadings, rooms, services } from "@/db/schema";
import { periodEnd } from "./period";

/**
 * Contracts that cover at least one day of the period: active ones, and ended ones
 * whose move-out falls in or after it (their last month still gets an invoice).
 */
export function coversPeriod(period: string) {
  return and(
    inArray(contracts.status, ["active", "ended", "terminated"]),
    lte(contracts.startDate, periodEnd(period)),
    or(isNull(contracts.moveOutDate), gte(contracts.moveOutDate, period)),
  );
}

export type SheetRow = {
  roomId: string;
  roomCode: string;
  serviceId: string;
  serviceName: string;
  unitName: string;
  /** Reading of this period, if already entered. */
  readingId: string | null;
  previousValue: number | null;
  currentValue: number | null;
  /** Last reading before this period; its current value is this period's start. */
  lastValue: number | null;
  lastPeriod: string | null;
  /** Used by an issued invoice: changing it would change money already asked for. */
  locked: boolean;
};

/**
 * One row per room and metered service for the rooms of a property that are rented
 * during the period. Read in the caller's transaction, so the save action checks
 * against the same data it writes.
 */
export async function loadReadingSheet(tx: Tx, propertyId: string, period: string): Promise<SheetRow[]> {
  const pairs = await tx
    .selectDistinct({
      roomId: rooms.id,
      roomCode: rooms.code,
      serviceId: services.id,
      serviceName: services.name,
      unitName: services.unitName,
      sortOrder: services.sortOrder,
    })
    .from(contracts)
    .innerJoin(rooms, eq(rooms.id, contracts.roomId))
    .innerJoin(contractServices, eq(contractServices.contractId, contracts.id))
    .innerJoin(services, eq(services.id, contractServices.serviceId))
    .where(
      and(
        eq(rooms.propertyId, propertyId),
        coversPeriod(period),
        inArray(services.calcMethod, ["metered", "metered_tiered"]),
      ),
    )
    .orderBy(asc(rooms.code), asc(services.sortOrder), asc(services.name));
  if (!pairs.length) return [];

  const roomIds = [...new Set(pairs.map((p) => p.roomId))];

  const [current, last] = await Promise.all([
    tx
      .select({
        id: meterReadings.id,
        roomId: meterReadings.roomId,
        serviceId: meterReadings.serviceId,
        previousValue: meterReadings.previousValue,
        currentValue: meterReadings.currentValue,
      })
      .from(meterReadings)
      .where(and(inArray(meterReadings.roomId, roomIds), eq(meterReadings.period, period))),
    tx
      .selectDistinctOn([meterReadings.roomId, meterReadings.serviceId], {
        roomId: meterReadings.roomId,
        serviceId: meterReadings.serviceId,
        currentValue: meterReadings.currentValue,
        period: meterReadings.period,
      })
      .from(meterReadings)
      .where(and(inArray(meterReadings.roomId, roomIds), lt(meterReadings.period, period)))
      .orderBy(meterReadings.roomId, meterReadings.serviceId, desc(meterReadings.period)),
  ]);

  const lockedIds = current.length
    ? new Set(
        (
          await tx
            .selectDistinct({ id: invoiceLines.meterReadingId })
            .from(invoiceLines)
            .innerJoin(invoices, eq(invoices.id, invoiceLines.invoiceId))
            .where(
              and(
                inArray(
                  invoiceLines.meterReadingId,
                  current.map((c) => c.id),
                ),
                notInArray(invoices.status, ["draft", "void"]),
              ),
            )
        ).map((r) => r.id),
      )
    : new Set<string | null>();

  const key = (roomId: string, serviceId: string) => `${roomId}:${serviceId}`;
  const currentBy = new Map(current.map((c) => [key(c.roomId, c.serviceId), c]));
  const lastBy = new Map(last.map((l) => [key(l.roomId, l.serviceId), l]));

  return pairs.map((p) => {
    const c = currentBy.get(key(p.roomId, p.serviceId));
    const l = lastBy.get(key(p.roomId, p.serviceId));
    return {
      roomId: p.roomId,
      roomCode: p.roomCode,
      serviceId: p.serviceId,
      serviceName: p.serviceName,
      unitName: p.unitName,
      readingId: c?.id ?? null,
      previousValue: c?.previousValue ?? null,
      currentValue: c?.currentValue ?? null,
      lastValue: l?.currentValue ?? null,
      lastPeriod: l?.period ?? null,
      locked: c ? lockedIds.has(c.id) : false,
    };
  });
}
