import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { describe, it } from "node:test";
import { parseSepayPayload, sepayDate, verifySepayRequest } from "./sepay";

const secret = "sepay-secret-abc123";
const body = JSON.stringify({ id: 92704, transferAmount: 5000000 });

function signed(ts: number, raw = body, key = secret) {
  return new Headers({
    "x-sepay-timestamp": String(ts),
    "x-sepay-signature": "sha256=" + createHmac("sha256", key).update(`${ts}.${raw}`).digest("hex"),
  });
}

describe("verifySepayRequest", () => {
  const now = 1_800_000_000;

  it("accepts a valid HMAC signature", () => {
    assert.equal(verifySepayRequest({ headers: signed(now), rawBody: body, secret, nowSeconds: now }), true);
  });

  it("rejects a tampered body, a wrong key or an old timestamp", () => {
    assert.equal(verifySepayRequest({ headers: signed(now), rawBody: body + " ", secret, nowSeconds: now }), false);
    assert.equal(verifySepayRequest({ headers: signed(now, body, "other"), rawBody: body, secret, nowSeconds: now }), false);
    assert.equal(verifySepayRequest({ headers: signed(now - 301), rawBody: body, secret, nowSeconds: now }), false);
  });

  it("accepts the API key header and nothing else", () => {
    const ok = new Headers({ authorization: `Apikey ${secret}` });
    assert.equal(verifySepayRequest({ headers: ok, rawBody: body, secret }), true);
    for (const auth of [`Apikey ${secret}x`, `Bearer ${secret}`, secret, ""]) {
      assert.equal(verifySepayRequest({ headers: new Headers({ authorization: auth }), rawBody: body, secret }), false);
    }
  });

  it("refuses everything when no secret is stored", () => {
    assert.equal(verifySepayRequest({ headers: new Headers({ authorization: "Apikey " }), rawBody: body, secret: "" }), false);
  });
});

describe("parseSepayPayload", () => {
  const sample = {
    id: 92704,
    gateway: "Vietcombank",
    transactionDate: "2024-07-02 11:08:33",
    accountNumber: "1017588888",
    subAccount: "",
    code: null,
    content: "STL7K2M9Q chuyen tien",
    transferType: "in",
    description: "NGUYEN VAN A chuyen tien",
    transferAmount: 5000000,
    accumulated: 105000000,
    referenceCode: "FT24012345678",
  };

  it("reads the documented example", () => {
    const p = parseSepayPayload(sample);
    assert.ok(p);
    assert.equal(p.id, "92704");
    assert.equal(p.transferAmount, 5000000);
    assert.equal(p.transferType, "in");
  });

  it("rejects malformed amounts and dates", () => {
    assert.equal(parseSepayPayload({ ...sample, transferAmount: -5 }), null);
    assert.equal(parseSepayPayload({ ...sample, transferAmount: 1.5 }), null);
    assert.equal(parseSepayPayload({ ...sample, transactionDate: "02/07/2024" }), null);
    assert.equal(parseSepayPayload(null), null);
  });

  it("reads dates as Vietnam time", () => {
    assert.equal(sepayDate("2026-12-18 09:15:00").toISOString(), "2026-12-18T02:15:00.000Z");
  });
});
