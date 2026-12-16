/**
 * A billing period is a month, stored as its first day ("2026-12-01") and written in
 * URLs as "2026-12". Pure string helpers: no Date objects, so no timezone drift.
 */

const PARAM_RE = /^(\d{4})-(0[1-9]|1[0-2])$/;

/** "2026-12" → "2026-12-01"; anything else → null. */
export function parsePeriodParam(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const m = PARAM_RE.exec(value);
  if (!m) return null;
  const year = Number(m[1]);
  if (year < 2000 || year > 2100) return null;
  return `${m[1]}-${m[2]}-01`;
}

/** "2026-12-01" → "2026-12". */
export function periodParam(period: string): string {
  return period.slice(0, 7);
}

/** The period a date falls in: "2026-12-16" → "2026-12-01". */
export function periodOf(isoDate: string): string {
  return `${isoDate.slice(0, 7)}-01`;
}

/** "2026-12-01" → "12/2026". */
export function periodLabel(period: string): string {
  return `${period.slice(5, 7)}/${period.slice(0, 4)}`;
}

export function shiftPeriod(period: string, months: number): string {
  const total = Number(period.slice(0, 4)) * 12 + Number(period.slice(5, 7)) - 1 + months;
  const y = Math.floor(total / 12);
  const m = (total % 12) + 1;
  return `${y}-${String(m).padStart(2, "0")}-01`;
}

/** Last day of the period's month. */
export function periodEnd(period: string): string {
  const y = Number(period.slice(0, 4));
  const m = Number(period.slice(5, 7));
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return `${period.slice(0, 7)}-${String(last).padStart(2, "0")}`;
}

/** Adds days to an ISO date. */
export function addDays(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

/** "HDN-202612-0007": invoice codes numbered per workspace and month. */
export function invoiceCode(period: string, seq: number): string {
  return `HDN-${period.slice(0, 4)}${period.slice(5, 7)}-${String(seq).padStart(4, "0")}`;
}
