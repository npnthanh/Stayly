import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildInvoiceInput, parseMeterValue, type ContractServiceForBilling } from "./build";
import { calculateInvoice } from "./calc";
import {
  addDays,
  invoiceCode,
  parsePeriodParam,
  periodEnd,
  periodLabel,
  periodOf,
  periodParam,
  shiftPeriod,
} from "./period";

describe("periods", () => {
  it("parses only real months", () => {
    assert.equal(parsePeriodParam("2026-12"), "2026-12-01");
    assert.equal(parsePeriodParam("2026-13"), null);
    assert.equal(parsePeriodParam("2026-1"), null);
    assert.equal(parsePeriodParam("2026-12-01"), null);
    assert.equal(parsePeriodParam(["2026-12"]), null);
    assert.equal(parsePeriodParam(undefined), null);
  });

  it("formats and shifts across years", () => {
    assert.equal(periodParam("2026-12-01"), "2026-12");
    assert.equal(periodLabel("2026-03-01"), "03/2026");
    assert.equal(periodOf("2026-12-16"), "2026-12-01");
    assert.equal(shiftPeriod("2026-12-01", 1), "2027-01-01");
    assert.equal(shiftPeriod("2026-01-01", -1), "2025-12-01");
    assert.equal(shiftPeriod("2026-05-01", -17), "2024-12-01");
  });

  it("finds month ends and adds days", () => {
    assert.equal(periodEnd("2028-02-01"), "2028-02-29");
    assert.equal(periodEnd("2026-04-01"), "2026-04-30");
    assert.equal(addDays("2026-12-29", 5), "2027-01-03");
  });

  it("numbers invoices per month", () => {
    assert.equal(invoiceCode("2026-12-01", 7), "HDN-202612-0007");
  });
});

describe("buildInvoiceInput", () => {
  const services: ContractServiceForBilling[] = [
    { serviceId: "e", name: "Điện", calcMethod: "metered", unitName: "kWh", unitPrice: 3500, unitPriceOverride: 4000, tiers: null, quantity: 1 },
    { serviceId: "w", name: "Nước", calcMethod: "per_person", unitName: "người", unitPrice: 100_000, unitPriceOverride: null, tiers: null, quantity: 1 },
    { serviceId: "x", name: "Gửi xe", calcMethod: "per_unit", unitName: "xe", unitPrice: 80_000, unitPriceOverride: null, tiers: null, quantity: 2 },
  ];
  const contract = { rentAmount: 3_000_000, startDate: "2026-06-01", moveOutDate: null, occupants: 2 };

  it("reports metered services without a reading", () => {
    const res = buildInvoiceInput({ period: "2026-12-01", contract, services, readings: [], roundingStep: 1 });
    assert.deepEqual(res, { missing: ["Điện"] });
  });

  it("uses the contract price and the reading", () => {
    const res = buildInvoiceInput({
      period: "2026-12-01",
      contract,
      services,
      readings: [{ id: "r1", serviceId: "e", previousValue: 1200, currentValue: 1290 }],
      roundingStep: 1000,
    });
    assert.ok("input" in res);
    const inv = calculateInvoice(res.input);
    // 3.000.000 + 90 × 4.000 + 2 × 100.000 + 2 × 80.000 = 3.720.000
    assert.equal(inv.total, 3_720_000);
    const elec = inv.lines.find((l) => l.serviceId === "e");
    assert.equal(elec?.meterReadingId, "r1");
    assert.equal(elec?.unitPrice, 4000);
  });
});

describe("parseMeterValue", () => {
  it("reads the ways landlords type meter values", () => {
    assert.equal(parseMeterValue("1290"), 1290);
    assert.equal(parseMeterValue(" 1 290 "), 1290);
    assert.equal(parseMeterValue("1.290"), 1290);
    assert.equal(parseMeterValue("12.345.678"), 12345678);
    assert.equal(parseMeterValue("1290,5"), 1290.5);
    assert.equal(parseMeterValue("1290.25"), 1290.25);
    assert.equal(parseMeterValue("0"), 0);
  });

  it("rejects what is not a meter value", () => {
    for (const bad of ["", "-5", "abc", "12,345,6", "1.2.3", "1290,555", "999999999"]) {
      assert.equal(parseMeterValue(bad), null, bad);
    }
  });
});
