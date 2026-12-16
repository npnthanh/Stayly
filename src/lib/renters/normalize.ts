/**
 * Normalizing Vietnamese identity data as people type it. Pure functions.
 */

/** "0901 234 567", "+84 901.234.567", "84901234567" → "0901234567"; null if not a VN mobile/landline. */
export function normalizePhone(input: string): string | null {
  let s = input.replace(/[\s.\-()]/g, "");
  if (s.startsWith("+84")) s = "0" + s.slice(3);
  else if (/^84\d{9,10}$/.test(s)) s = "0" + s.slice(2);
  return /^0\d{9,10}$/.test(s) ? s : null;
}

/** CCCD (12 digits) or old CMND (9 digits), spaces removed; null otherwise. */
export function normalizeIdNumber(input: string): string | null {
  const s = input.replace(/[\s.\-]/g, "");
  return /^(\d{9}|\d{12})$/.test(s) ? s : null;
}

/** "••••••••1234" — what the UI shows without an explicit reveal. */
export function maskIdNumber(last4: string | null | undefined): string | null {
  return last4 ? `••••••••${last4}` : null;
}

/** "HD-2026-0007" */
export function contractCode(year: number, seq: number): string {
  return `HD-${year}-${String(seq).padStart(4, "0")}`;
}

/** Valid calendar date in YYYY-MM-DD (what <input type="date"> submits). */
export function isIsoDate(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

/** Adds whole months to an ISO date, clamping to month end (2026-01-31 + 1 → 2026-02-28). */
export function addMonths(iso: string, months: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const target = new Date(Date.UTC(y, m - 1 + months, 1));
  const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(d, lastDay));
  return target.toISOString().slice(0, 10);
}

/** "2026-12-16" → "16/12/2026" */
export function formatDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
}
