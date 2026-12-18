import { connection } from "next/server";
import { findSepayAccount, receiveSepayTransfer } from "@/lib/payments/receive";
import { parseSepayPayload, verifySepayRequest } from "@/lib/payments/sepay";

/**
 * SePay "có tiền vào" webhook. Each Stayly bank account gets its own URL token, which
 * routes the call to one workspace; the request must then carry that account's secret
 * (HMAC signature or API key). SePay treats only 200 + {"success": true} as delivered
 * and retries otherwise, so duplicates and ignored events still answer success.
 */
const ok = () => Response.json({ success: true });
const fail = (status: number, message: string) => Response.json({ success: false, message }, { status });

export async function POST(request: Request, { params }: { params: Promise<{ token: string }> }) {
  await connection();
  const { token } = await params;
  const rawBody = await request.text();
  if (rawBody.length > 20_000) return fail(413, "payload too large");

  const account = await findSepayAccount(token);
  if (!account || !verifySepayRequest({ headers: request.headers, rawBody, secret: account.secret })) {
    return fail(401, "unauthorized");
  }

  let json: unknown;
  try {
    json = JSON.parse(rawBody);
  } catch {
    return fail(400, "send JSON");
  }
  const tx = parseSepayPayload(json);
  if (!tx) return fail(400, "unexpected payload");
  if (tx.transferType !== "in") return ok();

  const result = await receiveSepayTransfer(account, tx, json);
  return Response.json({ success: true, result });
}
