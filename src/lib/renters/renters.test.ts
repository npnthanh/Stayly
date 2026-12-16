import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { decryptWith, encryptWith, generateKey, parseKey } from "../crypto";
import { addMonths, contractCode, formatDate, isIsoDate, maskIdNumber, normalizeIdNumber, normalizePhone } from "./normalize";

describe("encryption", () => {
  const key = parseKey(generateKey());

  it("round-trips and never repeats ciphertext", () => {
    const a = encryptWith(key, "079203001234");
    const b = encryptWith(key, "079203001234");
    assert.notEqual(a, b);
    assert.match(a, /^v1:/);
    assert.equal(decryptWith(key, a), "079203001234");
  });

  it("rejects tampered data and wrong keys", () => {
    const enc = encryptWith(key, "079203001234");
    const raw = Buffer.from(enc.slice(3), "base64");
    raw[raw.length - 1] ^= 1;
    assert.throws(() => decryptWith(key, "v1:" + raw.toString("base64")));
    assert.throws(() => decryptWith(parseKey(generateKey()), enc));
  });

  it("requires a 32-byte key", () => {
    assert.throws(() => parseKey(Buffer.alloc(16).toString("base64")));
  });
});

describe("normalizePhone", () => {
  it("accepts common Vietnamese formats", () => {
    assert.equal(normalizePhone("0901 234 567"), "0901234567");
    assert.equal(normalizePhone("+84 901.234.567"), "0901234567");
    assert.equal(normalizePhone("84901234567"), "0901234567");
    assert.equal(normalizePhone("028 3822 1234"), "02838221234");
  });
  it("rejects non-numbers and wrong lengths", () => {
    assert.equal(normalizePhone("12345"), null);
    assert.equal(normalizePhone("abc0901234567"), null);
  });
});

describe("normalizeIdNumber", () => {
  it("accepts CCCD and CMND", () => {
    assert.equal(normalizeIdNumber("079 203 001 234"), "079203001234");
    assert.equal(normalizeIdNumber("123456789"), "123456789");
  });
  it("rejects other lengths", () => {
    assert.equal(normalizeIdNumber("12345"), null);
    assert.equal(normalizeIdNumber("0792030012345"), null);
  });
  it("masks to the last 4 digits", () => {
    assert.equal(maskIdNumber("1234"), "••••••••1234");
    assert.equal(maskIdNumber(null), null);
  });
});

describe("dates and codes", () => {
  it("validates ISO dates", () => {
    assert.ok(isIsoDate("2026-02-28"));
    assert.ok(!isIsoDate("2026-02-30"));
    assert.ok(!isIsoDate("16/12/2026"));
  });
  it("adds months with month-end clamping", () => {
    assert.equal(addMonths("2026-01-31", 1), "2026-02-28");
    assert.equal(addMonths("2026-06-15", 12), "2027-06-15");
    assert.equal(addMonths("2026-11-30", 3), "2027-02-28");
  });
  it("formats dates and contract codes", () => {
    assert.equal(formatDate("2026-12-16"), "16/12/2026");
    assert.equal(contractCode(2026, 7), "HD-2026-0007");
  });
});
