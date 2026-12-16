import type { CalcMethod, InvoiceInput, PriceTier, ServiceInput } from "./calc";

/**
 * Turns what the database holds for one contract into the input of calculateInvoice,
 * or says which meter readings are still missing. Pure, so it is unit-tested.
 */

export interface ContractForBilling {
  rentAmount: number;
  startDate: string;
  moveOutDate: string | null;
  occupants: number;
}

export interface ContractServiceForBilling {
  serviceId: string;
  name: string;
  calcMethod: CalcMethod;
  unitName: string;
  unitPrice: number;
  unitPriceOverride: number | null;
  tiers: PriceTier[] | null;
  quantity: number;
}

export interface ReadingForBilling {
  id: string;
  serviceId: string;
  previousValue: number;
  currentValue: number;
}

export const isMetered = (m: CalcMethod) => m === "metered" || m === "metered_tiered";

export function buildInvoiceInput(opts: {
  period: string;
  contract: ContractForBilling;
  services: ContractServiceForBilling[];
  readings: ReadingForBilling[];
  roundingStep: number;
}): { input: InvoiceInput } | { missing: string[] } {
  const byService = new Map(opts.readings.map((r) => [r.serviceId, r]));
  const missing: string[] = [];
  const services: ServiceInput[] = [];

  for (const s of opts.services) {
    const reading = byService.get(s.serviceId);
    if (isMetered(s.calcMethod) && !reading) {
      missing.push(s.name);
      continue;
    }
    services.push({
      serviceId: s.serviceId,
      name: s.name,
      calcMethod: s.calcMethod,
      unitName: s.unitName,
      // A contract-specific price wins; tiered services always use the price table.
      unitPrice: s.unitPriceOverride ?? s.unitPrice,
      tiers: s.tiers,
      quantity: s.quantity,
      reading: reading ? { readingId: reading.id, previous: reading.previousValue, current: reading.currentValue } : undefined,
    });
  }

  if (missing.length) return { missing };
  return {
    input: {
      period: opts.period,
      contract: opts.contract,
      services,
      roundingStep: opts.roundingStep,
    },
  };
}

/**
 * A meter value as typed by a landlord: "1290", "1.290" (thousands), "1290,5" or
 * "1290.5". Returns null when it is not a non-negative number with at most 2 decimals.
 */
export function parseMeterValue(input: string): number | null {
  const s = input.replace(/\s/g, "");
  if (!s) return null;
  let normalized: string;
  if (/^\d{1,3}(\.\d{3})+$/.test(s)) normalized = s.replace(/\./g, "");
  else if (/^\d+([.,]\d{1,2})?$/.test(s)) normalized = s.replace(",", ".");
  else return null;
  const n = Number(normalized);
  return Number.isFinite(n) && n <= 99_999_999 ? n : null;
}
