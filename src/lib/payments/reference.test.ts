import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { extractPaymentRefs, generatePaymentRef, vietQrImageUrl } from "./reference";

describe("payment references", () => {
  it("generates STL + 6 Crockford base32 chars", () => {
    for (let i = 0; i < 200; i++) {
      assert.match(generatePaymentRef(), /^STL[0-9A-HJKMNP-TV-Z]{6}$/);
    }
  });

  it("round-trips a generated ref through bank content", () => {
    const ref = generatePaymentRef();
    assert.deepEqual(extractPaymentRefs(`NGUYEN VAN A chuyen tien ${ref} phong 101`), [ref]);
  });

  it("tolerates lowercase, separators and O/I/L typos", () => {
    assert.deepEqual(extractPaymentRefs("ck stl-7k2m9q"), ["STL7K2M9Q"]);
    assert.deepEqual(extractPaymentRefs("STL 7KOMIQ tien nha"), ["STL7K0M1Q"]);
  });

  it("finds several refs when a renter pays two months at once", () => {
    assert.deepEqual(extractPaymentRefs("STL7K2M9Q STLAB12CD"), ["STL7K2M9Q", "STLAB12CD"]);
  });

  it("ignores longer tokens and empty content", () => {
    assert.deepEqual(extractPaymentRefs("STL7K2M9QX"), []);
    assert.deepEqual(extractPaymentRefs(null), []);
  });

  it("builds a VietQR quick-link URL", () => {
    const url = vietQrImageUrl({
      bankBin: "970436",
      accountNumber: "0123456789",
      accountName: "NGUYEN VAN A",
      amount: 3_897_500,
      paymentRef: "STL7K2M9Q",
    });
    assert.ok(url.startsWith("https://img.vietqr.io/image/970436-0123456789-compact2.png?"));
    assert.ok(url.includes("amount=3897500"));
    assert.ok(url.includes("addInfo=STL7K2M9Q"));
  });
});

describe("payment references with another prefix", () => {
  it("finds Stayly billing codes and ignores invoice codes", () => {
    const sty = generatePaymentRef("STY");
    assert.match(sty, /^STY[0-9A-HJKMNP-TV-Z]{6}$/);
    assert.deepEqual(extractPaymentRefs(`gia han stayly ${sty.toLowerCase()} STL7K2M9Q`, "STY"), [sty]);
    assert.deepEqual(extractPaymentRefs(`STL7K2M9Q`, "STY"), []);
  });
});
