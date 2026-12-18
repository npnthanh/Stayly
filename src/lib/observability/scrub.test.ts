import assert from "node:assert/strict";
import { test } from "node:test";
import { scrubEvent, scrubText, scrubUrl } from "./scrub";

test("masks tokens in public links", () => {
  assert.equal(scrubUrl("https://stayly.kivon.tech/i/AbCdEf123456?x=1"), "https://stayly.kivon.tech/i/[token]");
  assert.equal(scrubUrl("/r/k3j4h5g6f7d8s9a0q1w2e3r4"), "/r/[token]");
  assert.equal(scrubUrl("/reset-password/abc#frag"), "/reset-password/[token]");
  assert.equal(scrubUrl("/api/webhooks/sepay/tok_123"), "/api/webhooks/sepay/[token]");
  assert.equal(scrubUrl("/app/invoices/5f1c"), "/app/invoices/5f1c");
});

test("masks emails, ID numbers and phone numbers", () => {
  assert.equal(
    scrubText('Key (email)=(an.nguyen@gmail.com) already exists; cccd 079203001234, sđt 0901234567'),
    "Key (email)=([email]) already exists; cccd [number], sđt [number]",
  );
  // Short numbers (amounts, years) stay readable.
  assert.equal(scrubText("Phòng 101 nợ 2500000 từ 2026"), "Phòng 101 nợ 2500000 từ 2026");
});

test("keeps only the user id and drops request details", () => {
  const e = scrubEvent({
    user: { id: "u1", email: "a@b.co", ip_address: "1.2.3.4" },
    request: { url: "https://x/i/tok?y=1", query_string: "y=1", cookies: "s=1", data: { idNumber: "079203001234" }, headers: { cookie: "s", "user-agent": "UA" } },
    exception: { values: [{ value: "bad a@b.co", stacktrace: { frames: [{ vars: { secret: 1 } }] } }] },
    breadcrumbs: [{ message: "GET /r/abc", data: { url: "/r/abc?z", form: { a: 1 }, status: 500 } }],
  });
  assert.deepEqual(e.user, { id: "u1" });
  assert.deepEqual(e.request, { url: "https://x/i/[token]", headers: { "user-agent": "UA" } });
  assert.equal(e.exception!.values![0].value, "bad [email]");
  assert.equal(e.exception!.values![0].stacktrace!.frames![0].vars, undefined);
  assert.deepEqual(e.breadcrumbs![0], { message: "GET /r/[token]", data: { url: "/r/[token]", status: 500 } });
});
