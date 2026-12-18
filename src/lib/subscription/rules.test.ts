import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { addMonths, lockDate, nextBillingStep, purchasedPeriod, termPrice, type BillingTenant } from "./rules";

const d = (s: string) => new Date(s);

describe("termPrice", () => {
  it("discounts long terms and rounds to thousands", () => {
    assert.equal(termPrice(99_000, 1), 99_000);
    assert.equal(termPrice(99_000, 6), 534_000); // 594.000 − 10% = 534.600
    assert.equal(termPrice(299_000, 12), 2_870_000); // 3.588.000 − 20% = 2.870.400
  });
});

describe("addMonths", () => {
  it("keeps the day, clamping at month end", () => {
    assert.equal(addMonths(d("2026-01-31T05:00:00Z"), 1).toISOString(), "2026-02-28T05:00:00.000Z");
    assert.equal(addMonths(d("2026-12-15T00:00:00Z"), 12).toISOString(), "2027-12-15T00:00:00.000Z");
  });
});

describe("nextBillingStep", () => {
  const base: BillingTenant = { status: "trialing", trialEndsAt: d("2026-12-20T00:00:00Z"), paidUntil: null, suspendReason: null };

  it("reminds three days before the trial ends, then marks it past due", () => {
    assert.equal(nextBillingStep(base, d("2026-12-10T00:00:00Z")), null);
    assert.deepEqual(nextBillingStep(base, d("2026-12-18T00:00:00Z")), { status: null, notice: "expiring:2026-12-20" });
    assert.deepEqual(nextBillingStep(base, d("2026-12-20T00:00:01Z")), { status: "past_due", notice: "past_due:2026-12-20" });
  });

  it("locks after the grace period", () => {
    const pd = { ...base, status: "past_due" as const };
    assert.equal(nextBillingStep(pd, d("2026-12-26T23:00:00Z")), null);
    assert.equal(lockDate(pd)?.toISOString(), "2026-12-27T00:00:00.000Z");
    assert.deepEqual(nextBillingStep(pd, d("2026-12-27T00:00:00Z")), { status: "suspended", notice: "suspended:2026-12-20" });
  });

  it("never expires free or staff-granted workspaces, and leaves locked ones alone", () => {
    assert.equal(nextBillingStep({ ...base, status: "active", trialEndsAt: null }, d("2030-01-01T00:00:00Z")), null);
    assert.equal(nextBillingStep({ ...base, status: "suspended" }, d("2030-01-01T00:00:00Z")), null);
  });

  it("expires a paid period", () => {
    const paid = { ...base, status: "active" as const, paidUntil: d("2027-01-15T00:00:00Z") };
    assert.deepEqual(nextBillingStep(paid, d("2027-01-16T00:00:00Z")), { status: "past_due", notice: "past_due:2027-01-15" });
  });
});

describe("purchasedPeriod", () => {
  const now = d("2026-12-19T00:00:00Z");
  const starter = { id: "s", priceMonthly: 99_000 };
  const pro = { id: "p", priceMonthly: 299_000 };

  it("adds after the remaining trial", () => {
    const p = purchasedPeriod({ now, months: 1, plan: starter, current: { planId: "s", priceMonthly: 99_000, status: "trialing", trialEndsAt: d("2026-12-25T00:00:00Z"), paidUntil: null } });
    assert.equal(p.start.toISOString(), "2026-12-25T00:00:00.000Z");
    assert.equal(p.end.toISOString(), "2027-01-25T00:00:00.000Z");
  });

  it("starts today when past due", () => {
    const p = purchasedPeriod({ now, months: 6, plan: starter, current: { planId: "s", priceMonthly: 99_000, status: "past_due", trialEndsAt: d("2026-12-01T00:00:00Z"), paidUntil: null } });
    assert.equal(p.start.toISOString(), now.toISOString());
    assert.equal(p.end.toISOString(), "2027-06-19T00:00:00.000Z");
  });

  it("extends the same plan from its end date", () => {
    const p = purchasedPeriod({ now, months: 1, plan: starter, current: { planId: "s", priceMonthly: 99_000, status: "active", trialEndsAt: null, paidUntil: d("2027-01-10T00:00:00Z") } });
    assert.equal(p.start.toISOString(), "2027-01-10T00:00:00.000Z");
  });

  it("converts unused days when upgrading", () => {
    // 30 days left at 99k → about 9.93 days at 299k.
    const p = purchasedPeriod({ now, months: 1, plan: pro, current: { planId: "s", priceMonthly: 99_000, status: "active", trialEndsAt: null, paidUntil: d("2027-01-18T00:00:00Z") } });
    const credit = (p.start.getTime() - now.getTime()) / 86_400_000;
    assert.ok(credit > 9.9 && credit < 10, String(credit));
  });
});
