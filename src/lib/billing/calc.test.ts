import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { billedDays, calculateInvoice, daysInMonth, roundTo, tieredCost, type PriceTier } from "./calc";

// Example tiers in the style of EVN's residential tariff (cumulative kWh).
const tiers: PriceTier[] = [
  { upTo: 50, price: 1984 },
  { upTo: 100, price: 2050 },
  { upTo: 200, price: 2380 },
  { upTo: 300, price: 2998 },
  { upTo: 400, price: 3350 },
  { upTo: null, price: 3460 },
];

describe("dates", () => {
  it("counts days in month, leap years included", () => {
    assert.equal(daysInMonth("2026-12-01"), 31);
    assert.equal(daysInMonth("2028-02-01"), 29);
    assert.equal(daysInMonth("2026-02-01"), 28);
  });

  it("bills the full month when the contract covers it", () => {
    assert.equal(billedDays("2026-12-01", "2026-01-10"), 31);
  });

  it("bills from move-in day to month end, both inclusive", () => {
    assert.equal(billedDays("2026-12-01", "2026-12-16"), 16);
  });

  it("bills up to the move-out day", () => {
    assert.equal(billedDays("2026-12-01", "2026-01-01", "2026-12-10"), 10);
  });

  it("bills nothing when the contract has not started", () => {
    assert.equal(billedDays("2026-12-01", "2027-01-05"), 0);
  });
});

describe("tieredCost", () => {
  it("splits usage across tiers", () => {
    const { amount, breakdown } = tieredCost(120, tiers);
    assert.deepEqual(
      breakdown.map((b) => b.units),
      [50, 50, 20],
    );
    assert.equal(amount, 50 * 1984 + 50 * 2050 + 20 * 2380);
  });

  it("uses the open-ended last tier", () => {
    const { breakdown } = tieredCost(450, tiers);
    assert.equal(breakdown.at(-1)?.units, 50);
    assert.equal(breakdown.at(-1)?.price, 3460);
  });

  it("handles zero usage", () => {
    assert.equal(tieredCost(0, tiers).amount, 0);
  });

  it("rejects tiers without an open-ended last tier", () => {
    assert.throws(() => tieredCost(500, [{ upTo: 100, price: 1000 }]));
  });
});

describe("roundTo", () => {
  it("rounds to the nearest step", () => {
    assert.equal(roundTo(3_456_499, 1000), 3_456_000);
    assert.equal(roundTo(3_456_500, 1000), 3_457_000);
    assert.equal(roundTo(1234, 1), 1234);
  });
});

describe("calculateInvoice", () => {
  const services = [
    {
      serviceId: "elec",
      name: "Điện",
      calcMethod: "metered" as const,
      unitName: "kWh",
      unitPrice: 3500,
      reading: { previous: 1200, current: 1325 },
    },
    {
      serviceId: "water",
      name: "Nước",
      calcMethod: "per_person" as const,
      unitName: "người",
      unitPrice: 100_000,
    },
    { serviceId: "wifi", name: "Internet", calcMethod: "per_room" as const, unitName: "phòng", unitPrice: 100_000 },
    {
      serviceId: "parking",
      name: "Gửi xe",
      calcMethod: "per_unit" as const,
      unitName: "xe",
      unitPrice: 80_000,
      quantity: 2,
    },
  ];

  it("builds a full-month invoice", () => {
    const r = calculateInvoice({
      period: "2026-12-01",
      contract: { rentAmount: 3_000_000, startDate: "2026-06-01", occupants: 2 },
      services,
    });
    const byId = Object.fromEntries(r.lines.map((l) => [l.serviceId ?? l.kind, l.amount]));
    assert.equal(byId.rent, 3_000_000);
    assert.equal(byId.elec, 125 * 3500);
    assert.equal(byId.water, 200_000);
    assert.equal(byId.wifi, 100_000);
    assert.equal(byId.parking, 160_000);
    assert.equal(r.total, 3_000_000 + 437_500 + 200_000 + 100_000 + 160_000);
  });

  it("prorates rent and fixed services but not metered usage", () => {
    const r = calculateInvoice({
      period: "2026-12-01",
      contract: { rentAmount: 3_100_000, startDate: "2026-12-22", occupants: 1 },
      services,
    });
    const byId = Object.fromEntries(r.lines.map((l) => [l.serviceId ?? l.kind, l.amount]));
    assert.equal(r.proration.daysBilled, 10);
    assert.equal(byId.rent, 1_000_000); // 3.1M × 10/31
    assert.equal(byId.wifi, Math.round(100_000 * (10 / 31)));
    assert.equal(byId.elec, 125 * 3500);
  });

  it("carries over debt and rounds the total with an adjustment line", () => {
    const r = calculateInvoice({
      period: "2026-12-01",
      contract: { rentAmount: 2_500_000, startDate: "2026-01-01", occupants: 1 },
      services: [{ ...services[0], reading: { previous: 0, current: 33.3 } }],
      carryOverDebt: 150_000,
      roundingStep: 1000,
    });
    // 2.5M + 33.3 × 3500 (116,550) + 150,000 = 2,766,550 → 2,767,000
    assert.equal(r.subtotal, 2_766_550);
    assert.equal(r.total, 2_767_000);
    assert.equal(r.lines.at(-1)?.kind, "adjustment");
    assert.equal(r.lines.at(-1)?.amount, 450);
  });

  it("refuses a meter reading that went backwards", () => {
    assert.throws(
      () =>
        calculateInvoice({
          period: "2026-12-01",
          contract: { rentAmount: 1, startDate: "2026-01-01", occupants: 1 },
          services: [{ ...services[0], reading: { previous: 500, current: 10 } }],
        }),
      /lower than the previous/,
    );
  });

  it("bills tiered electricity with a breakdown", () => {
    const r = calculateInvoice({
      period: "2026-12-01",
      contract: { rentAmount: 0, startDate: "2026-01-01", occupants: 1 },
      services: [
        {
          serviceId: "elec",
          name: "Điện",
          calcMethod: "metered_tiered",
          unitName: "kWh",
          unitPrice: 0,
          tiers,
          reading: { previous: 0, current: 120 },
        },
      ],
    });
    const elec = r.lines.find((l) => l.serviceId === "elec");
    assert.equal(elec?.amount, 50 * 1984 + 50 * 2050 + 20 * 2380);
    assert.ok(Array.isArray(elec?.meta?.tiers));
  });
});
