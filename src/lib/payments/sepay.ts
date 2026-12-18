import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";

/**
 * SePay bank-transfer webhooks (https://developer.sepay.vn/vi/sepay-webhooks).
 * Pure helpers, unit-tested: request authentication and payload parsing.
 *
 * SePay sends one POST per bank transaction, JSON by default, and retries on network
 * errors. It counts a delivery as done only on HTTP 200/201 with {"success": true},
 * and resends the same `id` on retries, so `id` is the dedup key.
 */

/** Signed requests older or newer than this are refused (replay protection). */
export const MAX_CLOCK_SKEW_SECONDS = 300;

function safeEqual(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/**
 * Accepts either auth mode a landlord may pick in SePay:
 * - HMAC-SHA256: `X-SePay-Signature: sha256=<hex>` over `<X-SePay-Timestamp>.<raw body>`;
 * - API Key: `Authorization: Apikey <key>`.
 * The same stored secret serves both. Anything else (no auth, OAuth) is refused.
 */
export function verifySepayRequest(opts: {
  headers: Headers;
  rawBody: string;
  secret: string;
  nowSeconds?: number;
}): boolean {
  const { headers, rawBody, secret } = opts;
  if (!secret) return false;

  const signature = headers.get("x-sepay-signature");
  if (signature) {
    const ts = headers.get("x-sepay-timestamp") ?? "";
    if (!/^\d{1,12}$/.test(ts)) return false;
    const now = opts.nowSeconds ?? Math.floor(Date.now() / 1000);
    if (Math.abs(now - Number(ts)) > MAX_CLOCK_SKEW_SECONDS) return false;
    const expected = "sha256=" + createHmac("sha256", secret).update(`${ts}.${rawBody}`).digest("hex");
    return safeEqual(signature.trim().toLowerCase(), expected);
  }

  const auth = headers.get("authorization") ?? "";
  const m = /^apikey\s+(.+)$/i.exec(auth.trim());
  return m !== null && safeEqual(m[1].trim(), secret);
}

const payloadSchema = z.object({
  id: z.union([z.number().int().positive(), z.string().regex(/^\d+$/)]).transform(String),
  gateway: z.string().max(100).nullish(),
  transactionDate: z.string().regex(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/),
  accountNumber: z.string().max(40).nullish(),
  subAccount: z.string().max(40).nullish(),
  code: z.string().max(100).nullish(),
  content: z.string().max(1000).nullish(),
  transferType: z.enum(["in", "out"]),
  description: z.string().max(1000).nullish(),
  transferAmount: z.coerce.number().int().positive().max(1e13),
  referenceCode: z.string().max(100).nullish(),
});

export type SepayTransaction = z.infer<typeof payloadSchema>;

export function parseSepayPayload(json: unknown): SepayTransaction | null {
  const r = payloadSchema.safeParse(json);
  return r.success ? r.data : null;
}

/** SePay dates are Vietnam local time without an offset: "2026-12-18 09:15:00". */
export function sepayDate(value: string): Date {
  return new Date(`${value.replace(" ", "T")}+07:00`);
}
