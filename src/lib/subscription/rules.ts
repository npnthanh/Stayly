/**
 * Stayly subscription rules: prices, periods and what happens when time runs out.
 * Pure functions (no database), unit-tested.
 */

export const GRACE_DAYS = 7;
export const REMIND_DAYS_BEFORE = 3;
const DAY = 86_400_000;

/** Terms a landlord can pay for, with the discount for paying ahead. */
export const TERMS = [
  { months: 1, discount: 0, label: "1 tháng" },
  { months: 6, discount: 0.1, label: "6 tháng" },
  { months: 12, discount: 0.2, label: "12 tháng" },
] as const;

export type TermMonths = (typeof TERMS)[number]["months"];

export function isTerm(months: number): months is TermMonths {
  return TERMS.some((t) => t.months === months);
}

/** Price of a term, rounded down to whole thousands of đồng. */
export function termPrice(priceMonthly: number, months: TermMonths): number {
  const term = TERMS.find((t) => t.months === months)!;
  return Math.floor((priceMonthly * months * (1 - term.discount)) / 1000) * 1000;
}

/** Same day-of-month `months` later; clamps to the month's last day (31/1 + 1 → 28/2). */
export function addMonths(date: Date, months: number): Date {
  const d = new Date(date);
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + months);
  const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(day, last));
  return d;
}

export type BillingTenant = {
  status: "trialing" | "active" | "past_due" | "suspended" | "cancelled";
  trialEndsAt: Date | null;
  paidUntil: Date | null;
  suspendReason: string | null;
};

/** When the workspace's current access ends: the paid period, or else the trial. */
export function accessEndsAt(t: Pick<BillingTenant, "trialEndsAt" | "paidUntil">): Date | null {
  return t.paidUntil ?? t.trialEndsAt;
}

/** The day a past-due workspace gets locked. */
export function lockDate(t: Pick<BillingTenant, "trialEndsAt" | "paidUntil">): Date | null {
  const end = accessEndsAt(t);
  return end ? new Date(end.getTime() + GRACE_DAYS * DAY) : null;
}

export type BillingStep = { status: "past_due" | "suspended"; notice: string } | { status: null; notice: string } | null;

/**
 * What the daily job should do with one workspace. Only trial and paid periods expire:
 * an active workspace without paidUntil (free plan, or given by Stayly) never does, and
 * workspaces locked or cancelled by staff are left alone.
 */
export function nextBillingStep(t: BillingTenant, now: Date): BillingStep {
  if (t.status === "trialing" || (t.status === "active" && t.paidUntil)) {
    const end = t.status === "trialing" ? t.trialEndsAt : t.paidUntil;
    if (!end) return null;
    const key = end.toISOString().slice(0, 10);
    if (end <= now) return { status: "past_due", notice: `past_due:${key}` };
    if (end.getTime() - now.getTime() <= REMIND_DAYS_BEFORE * DAY) return { status: null, notice: `expiring:${key}` };
    return null;
  }
  if (t.status === "past_due") {
    const lock = lockDate(t);
    if (lock && lock <= now) return { status: "suspended", notice: `suspended:${accessEndsAt(t)!.toISOString().slice(0, 10)}` };
  }
  return null;
}

/**
 * The period a payment buys. Paying early adds on after what is left (trial included).
 * Switching to another paid plan converts the unused paid days at the old price into
 * days at the new price, so nobody loses or gains money by changing plan.
 */
export function purchasedPeriod(opts: {
  now: Date;
  months: TermMonths;
  current: { planId: string | null; priceMonthly: number; status: BillingTenant["status"]; trialEndsAt: Date | null; paidUntil: Date | null };
  plan: { id: string; priceMonthly: number };
}): { start: Date; end: Date } {
  const { now, current, plan } = opts;
  let start = now;
  if (current.paidUntil && current.paidUntil > now) {
    if (current.planId === plan.id || current.priceMonthly <= 0 || plan.priceMonthly <= 0) {
      start = current.planId === plan.id ? current.paidUntil : now;
    } else {
      const leftMs = (current.paidUntil.getTime() - now.getTime()) * (current.priceMonthly / plan.priceMonthly);
      start = new Date(now.getTime() + Math.round(leftMs));
    }
  } else if (current.status === "trialing" && current.trialEndsAt && current.trialEndsAt > now) {
    start = current.trialEndsAt;
  }
  return { start, end: addMonths(start, opts.months) };
}

/** Billing codes in transfer content: "STY" + 6 Crockford base32 chars. */
export const BILLING_CODE_PREFIX = "STY";
