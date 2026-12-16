import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { formatTiers, formatVnd, parseTiers, parseVnd } from "./money";

describe("parseVnd", () => {
  it("reads plain and separated numbers", () => {
    assert.equal(parseVnd("3500000"), 3_500_000);
    assert.equal(parseVnd("3.500.000"), 3_500_000);
    assert.equal(parseVnd("3,500,000"), 3_500_000);
    assert.equal(parseVnd(" 3 500 000 đ "), 3_500_000);
    assert.equal(parseVnd("0"), 0);
  });

  it("reads Vietnamese shorthands", () => {
    assert.equal(parseVnd("3tr5"), 3_500_000);
    assert.equal(parseVnd("3tr"), 3_000_000);
    assert.equal(parseVnd("2tr25"), 2_250_000);
    assert.equal(parseVnd("3,5tr"), 3_500_000);
    assert.equal(parseVnd("3.5 triệu"), 3_500_000);
    assert.equal(parseVnd("500k"), 500_000);
    assert.equal(parseVnd("100 nghìn"), 100_000);
  });

  it("rejects things that are not amounts", () => {
    assert.equal(parseVnd(""), null);
    assert.equal(parseVnd("abc"), null);
    assert.equal(parseVnd("-500"), null);
    assert.equal(parseVnd("3.50"), null); // ambiguous: not a thousands group
  });
});

describe("formatVnd", () => {
  it("uses dots as thousands separators", () => {
    assert.equal(formatVnd(3_500_000), "3.500.000 đ");
  });
});

describe("parseTiers", () => {
  it("parses tiers with an open-ended last line", () => {
    const r = parseTiers("50 1.984\n100 2.050\n- 3.460");
    assert.deepEqual(r, {
      tiers: [
        { upTo: 50, price: 1984 },
        { upTo: 100, price: 2050 },
        { upTo: null, price: 3460 },
      ],
    });
  });

  it("accepts 'trên' and separators", () => {
    const r = parseTiers("50: 1984\ntrên = 2050");
    assert.ok("tiers" in r && r.tiers.length === 2 && r.tiers[1].upTo === null);
  });

  it("requires ascending bounds and an open last tier", () => {
    assert.ok("error" in parseTiers("100 2000\n50 1000\n- 3000"));
    assert.ok("error" in parseTiers("50 1000\n100 2000"));
    assert.ok("error" in parseTiers("- 1000\n50 2000"));
    assert.ok("error" in parseTiers(""));
  });

  it("round-trips through formatTiers", () => {
    const text = formatTiers([
      { upTo: 50, price: 1984 },
      { upTo: null, price: 3460 },
    ]);
    assert.equal(text, "50 1.984\n- 3.460");
    assert.deepEqual(parseTiers(text), {
      tiers: [
        { upTo: 50, price: 1984 },
        { upTo: null, price: 3460 },
      ],
    });
  });
});
