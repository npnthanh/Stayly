import "server-only";
import { and, eq, inArray } from "drizzle-orm";
import { adminDb, withTenant } from "@/db";
import { bankAccounts, invoices, payments } from "@/db/schema";
import { audit } from "@/lib/audit";
import { decryptSecret } from "@/lib/payments/secrets";
import { syncPaymentStatus, allocate } from "./allocate";
import { extractPaymentRefs } from "./reference";
import { sepayDate, type SepayTransaction } from "./sepay";

/** Webhook URL tokens: 18 random bytes, base64url. */
export const HOOK_TOKEN_RE = /^[A-Za-z0-9_-]{24}$/;

/** The bank account a SePay webhook URL belongs to, with its decrypted secret. */
export async function findSepayAccount(token: string) {
  if (!HOOK_TOKEN_RE.test(token)) return null;
  const [acc] = await adminDb
    .select({ id: bankAccounts.id, tenantId: bankAccounts.tenantId, secret: bankAccounts.webhookSecretEncrypted })
    .from(bankAccounts)
    .where(and(eq(bankAccounts.provider, "sepay"), eq(bankAccounts.providerAccountId, token), eq(bankAccounts.isActive, true)));
  if (!acc?.secret) return null;
  return { id: acc.id, tenantId: acc.tenantId, secret: decryptSecret(acc.secret) };
}

export type ReceiveResult = "duplicate" | "matched" | "partially_matched" | "unmatched";

/**
 * Records one incoming transfer and pays the invoices whose STL reference appears in
 * its content. Idempotent: a retried delivery (same SePay id) changes nothing.
 * Money that matches nothing, or is more than the invoices owe, waits on "Tiền vào".
 */
export async function receiveSepayTransfer(
  account: { id: string; tenantId: string },
  tx: SepayTransaction,
  raw: unknown,
): Promise<ReceiveResult> {
  return withTenant({ tenantId: account.tenantId }, async (db) => {
    const content = [tx.content, tx.code].filter(Boolean).join(" ");
    const [p] = await db
      .insert(payments)
      .values({
        tenantId: account.tenantId,
        bankAccountId: account.id,
        method: "bank_transfer",
        amount: tx.transferAmount,
        paidAt: sepayDate(tx.transactionDate),
        providerTxnId: tx.id,
        content: tx.content ?? null,
        note: tx.referenceCode ? `Mã GD ngân hàng ${tx.referenceCode}` : null,
        status: "unmatched",
        raw: raw as object,
      })
      .onConflictDoNothing()
      .returning({ id: payments.id });
    if (!p) return "duplicate";

    const refs = extractPaymentRefs(content);
    const matched = refs.length
      ? await db.select({ id: invoices.id }).from(invoices).where(inArray(invoices.paymentRef, refs))
      : [];
    const applied = await allocate(db, {
      tenantId: account.tenantId,
      paymentId: p.id,
      amount: tx.transferAmount,
      invoiceIds: matched.map((m) => m.id),
    });
    const res = await syncPaymentStatus(db, p.id);
    await audit(db, {
      tenantId: account.tenantId,
      actorUserId: null,
      action: "payment.bank_receive",
      entity: "payment",
      entityId: p.id,
      data: { provider: "sepay", amount: tx.transferAmount, applied, refs },
    });
    return (res?.status ?? "unmatched") as ReceiveResult;
  });
}
