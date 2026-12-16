/**
 * Pure invoice calculation: no database, no clock. Everything it needs is passed in,
 * so it can be unit-tested and re-run to explain any invoice line to a renter.
 *
 * Dates are ISO "YYYY-MM-DD" strings handled in UTC to avoid timezone drift.
 */

import { formatNumber } from "../money";

export type CalcMethod = "metered" | "metered_tiered" | "per_person" | "per_room" | "per_unit";

export type PriceTier = { upTo: number | null; price: number };

export interface ServiceInput {
  serviceId: string;
  name: string;
  calcMethod: CalcMethod;
  unitName: string;
  unitPrice: number;
  tiers?: PriceTier[] | null;
  /** per_unit: number of units in the contract (e.g. 2 motorbikes). */
  quantity?: number;
  /** Required for metered methods. */
  reading?: { readingId?: string; previous: number; current: number };
}

export interface InvoiceInput {
  /** First day of the billing month, e.g. "2026-12-01". */
  period: string;
  contract: {
    rentAmount: number;
    startDate: string;
    moveOutDate?: string | null;
    occupants: number;
  };
  services: ServiceInput[];
  /** Unpaid balance from earlier invoices, carried into this one. */
  carryOverDebt?: number;
  /** Round the final total to this step in đồng (e.g. 1000). Default 1 = no rounding. */
  roundingStep?: number;
}

export type LineKind = "rent" | "service" | "debt_carryover" | "adjustment";

export interface InvoiceLine {
  kind: LineKind;
  serviceId?: string;
  meterReadingId?: string;
  description: string;
  quantity: number;
  unitPrice: number;
  amount: number;
  meta?: Record<string, unknown>;
}

export interface InvoiceResult {
  lines: InvoiceLine[];
  subtotal: number;
  total: number;
  /** Days billed / days in month for rent and fixed services. */
  proration: { daysBilled: number; daysInMonth: number; ratio: number };
}

/* ---------------------------- date helpers ---------------------------- */

const DAY_MS = 86_400_000;

function parseDate(s: string): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) throw new Error(`Invalid date "${s}", expected YYYY-MM-DD`);
  return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}

export function daysInMonth(period: string): number {
  const t = new Date(parseDate(period));
  return new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate();
}

/** Number of days the contract covers inside the billing month, both ends inclusive. */
export function billedDays(period: string, startDate: string, moveOutDate?: string | null): number {
  const monthStart = parseDate(period);
  if (new Date(monthStart).getUTCDate() !== 1) throw new Error("period must be the first day of a month");
  const monthEnd = monthStart + (daysInMonth(period) - 1) * DAY_MS;

  const from = Math.max(monthStart, parseDate(startDate));
  const to = Math.min(monthEnd, moveOutDate ? parseDate(moveOutDate) : monthEnd);
  if (to < from) return 0;
  return Math.round((to - from) / DAY_MS) + 1;
}

/* --------------------------- price helpers ---------------------------- */

/** Cost of `usage` units under cumulative tiers (like EVN's residential tariff). */
export function tieredCost(usage: number, tiers: PriceTier[]): { amount: number; breakdown: { units: number; price: number; amount: number }[] } {
  if (usage < 0) throw new Error("usage must be >= 0");
  if (tiers.length === 0) throw new Error("tiers must not be empty");

  const breakdown: { units: number; price: number; amount: number }[] = [];
  let remaining = usage;
  let lowerBound = 0;
  for (const tier of tiers) {
    if (remaining <= 0) break;
    const width = tier.upTo === null ? Infinity : tier.upTo - lowerBound;
    if (width <= 0) throw new Error("tiers must be sorted by upTo ascending");
    const units = Math.min(remaining, width);
    breakdown.push({ units, price: tier.price, amount: Math.round(units * tier.price) });
    remaining -= units;
    if (tier.upTo !== null) lowerBound = tier.upTo;
  }
  if (remaining > 0) throw new Error("last tier must have upTo = null");

  return { amount: breakdown.reduce((s, b) => s + b.amount, 0), breakdown };
}

export function roundTo(amount: number, step: number): number {
  if (step <= 1) return Math.round(amount);
  return Math.round(amount / step) * step;
}

/* ------------------------------ invoice ------------------------------- */

export function calculateInvoice(input: InvoiceInput): InvoiceResult {
  const dim = daysInMonth(input.period);
  const days = billedDays(input.period, input.contract.startDate, input.contract.moveOutDate);
  const ratio = days / dim;
  const prorated = days < dim;
  const prorateNote = prorated ? ` (${days}/${dim} ngày)` : "";

  const lines: InvoiceLine[] = [];

  if (days > 0) {
    lines.push({
      kind: "rent",
      description: `Tiền phòng${prorateNote}`,
      quantity: 1,
      unitPrice: input.contract.rentAmount,
      amount: Math.round(input.contract.rentAmount * ratio),
      meta: prorated ? { daysBilled: days, daysInMonth: dim } : undefined,
    });
  }

  for (const s of input.services) {
    const line = serviceLine(s, input.contract.occupants, ratio, prorateNote, days > 0);
    if (line) lines.push(line);
  }

  if (input.carryOverDebt && input.carryOverDebt > 0) {
    lines.push({
      kind: "debt_carryover",
      description: "Nợ kỳ trước",
      quantity: 1,
      unitPrice: input.carryOverDebt,
      amount: input.carryOverDebt,
    });
  }

  const subtotal = lines.reduce((sum, l) => sum + l.amount, 0);
  const total = roundTo(subtotal, input.roundingStep ?? 1);
  if (total !== subtotal) {
    lines.push({
      kind: "adjustment",
      description: "Làm tròn",
      quantity: 1,
      unitPrice: total - subtotal,
      amount: total - subtotal,
    });
  }

  return { lines, subtotal, total, proration: { daysBilled: days, daysInMonth: dim, ratio } };
}

function serviceLine(
  s: ServiceInput,
  occupants: number,
  ratio: number,
  prorateNote: string,
  occupied: boolean,
): InvoiceLine | null {
  const base = { kind: "service" as const, serviceId: s.serviceId };

  switch (s.calcMethod) {
    case "metered":
    case "metered_tiered": {
      // Metered usage is billed on what was actually used, never prorated.
      if (!s.reading) throw new Error(`Missing meter reading for "${s.name}"`);
      const usage = round2(s.reading.current - s.reading.previous);
      if (usage < 0) {
        throw new Error(`"${s.name}": new reading is lower than the previous one (meter replaced?)`);
      }
      const readingNote = `${s.name} (${formatNumber(s.reading.previous)} → ${formatNumber(s.reading.current)})`;
      if (s.calcMethod === "metered") {
        return {
          ...base,
          meterReadingId: s.reading.readingId,
          description: readingNote,
          quantity: usage,
          unitPrice: s.unitPrice,
          amount: Math.round(usage * s.unitPrice),
        };
      }
      if (!s.tiers?.length) throw new Error(`"${s.name}" uses tiered pricing but has no tiers`);
      const { amount, breakdown } = tieredCost(usage, s.tiers);
      return {
        ...base,
        meterReadingId: s.reading.readingId,
        description: `${readingNote}, giá bậc thang`,
        quantity: usage,
        unitPrice: usage > 0 ? Math.round(amount / usage) : 0,
        amount,
        meta: { tiers: breakdown },
      };
    }
    case "per_person":
    case "per_room":
    case "per_unit": {
      if (!occupied) return null;
      const quantity =
        s.calcMethod === "per_person" ? occupants : s.calcMethod === "per_unit" ? (s.quantity ?? 1) : 1;
      if (quantity <= 0) return null;
      return {
        ...base,
        description: `${s.name}${quantity > 1 ? ` × ${quantity} ${s.unitName}` : ""}${prorateNote}`,
        quantity,
        unitPrice: s.unitPrice,
        amount: Math.round(quantity * s.unitPrice * ratio),
      };
    }
  }
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
