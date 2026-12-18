import { randomBytes } from "node:crypto";

/**
 * Payment reference written in the bank transfer content, e.g. "STL7K2M9Q".
 * Banks often strip spaces, punctuation and lowercase, and renters retype it by hand,
 * so the code uses Crockford base32 (no I, L, O, U) and the parser tolerates noise.
 */

const PREFIX = "STL";
const ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
const CODE_LENGTH = 6; // 32^6 ≈ 1.07 billion codes

export function generatePaymentRef(prefix: string = PREFIX): string {
  const bytes = randomBytes(CODE_LENGTH);
  let code = "";
  for (const b of bytes) code += ALPHABET[b & 31];
  return prefix + code;
}

/** Unguessable token for the public invoice page (pay.stayly.vn/i/<token>). */
export function generatePublicToken(): string {
  return randomBytes(18).toString("base64url");
}

/**
 * Finds every Stayly reference in a bank transaction description.
 * Returns normalized refs ("STL" + 6 chars) in order, without duplicates.
 */
export function extractPaymentRefs(content: string | null | undefined, prefix: string = PREFIX): string[] {
  if (!content || !/^[A-Z]{2,5}$/.test(prefix)) return [];
  const normalized = content.toUpperCase();
  const re = new RegExp(`${prefix}[\\s\\-_.]?([0-9A-Z]{6})(?![0-9A-Z])`, "g");
  const found = new Set<string>();
  for (const m of normalized.matchAll(re)) {
    // Undo the usual retyping mistakes: O→0, I/L→1.
    const code = m[1].replace(/O/g, "0").replace(/[IL]/g, "1");
    if ([...code].every((c) => ALPHABET.includes(c))) found.add(prefix + code);
  }
  return [...found];
}

/**
 * Quick-link image URL from img.vietqr.io for a NAPAS 247 transfer.
 * The renter scans it in any banking app; amount and content come pre-filled.
 */
export function vietQrImageUrl(opts: {
  bankBin: string;
  accountNumber: string;
  accountName: string;
  amount: number;
  paymentRef: string;
}): string {
  const params = new URLSearchParams({
    amount: String(Math.round(opts.amount)),
    addInfo: opts.paymentRef,
    accountName: opts.accountName,
  });
  return `https://img.vietqr.io/image/${opts.bankBin}-${opts.accountNumber}-compact2.png?${params}`;
}
