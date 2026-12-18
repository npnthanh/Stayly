import { connection } from "next/server";
import { env } from "@/env";
import { parseSepayPayload, verifySepayRequest } from "@/lib/payments/sepay";
import { receiveStaylyTransfer } from "@/lib/subscription/billing";

/**
 * SePay webhook for Stayly's own bank account: landlords paying for their plan.
 * Authenticated with SEPAY_STAYLY_KEY (API key or HMAC). See /api/webhooks/sepay/[token]
 * for the landlords' own accounts.
 */
const fail = (status: number, message: string) => Response.json({ success: false, message }, { status });

export async function POST(request: Request) {
  await connection();
  if (!env.SEPAY_STAYLY_KEY) return fail(503, "not configured");
  const rawBody = await request.text();
  if (rawBody.length > 20_000) return fail(413, "payload too large");
  if (!verifySepayRequest({ headers: request.headers, rawBody, secret: env.SEPAY_STAYLY_KEY })) return fail(401, "unauthorized");

  let json: unknown;
  try {
    json = JSON.parse(rawBody);
  } catch {
    return fail(400, "send JSON");
  }
  const txn = parseSepayPayload(json);
  if (!txn) return fail(400, "unexpected payload");
  if (txn.transferType !== "in") return Response.json({ success: true });

  const result = await receiveStaylyTransfer(txn, json);
  return Response.json({ success: true, result });
}
