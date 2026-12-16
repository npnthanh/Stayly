import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

/**
 * AES-256-GCM for personal data at rest (CCCD numbers, webhook secrets).
 * Format: "v1:" + base64(iv[12] | tag[16] | ciphertext). The version prefix lets the
 * key or algorithm change later while old values still decrypt.
 *
 * Losing the key makes every encrypted value unreadable: back it up with the database.
 */

const VERSION = "v1";

export function parseKey(base64: string): Buffer {
  const key = Buffer.from(base64, "base64");
  if (key.length !== 32) throw new Error("Encryption key must be 32 bytes, base64-encoded");
  return key;
}

export function encryptWith(key: Buffer, plaintext: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const body = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  return `${VERSION}:${Buffer.concat([iv, cipher.getAuthTag(), body]).toString("base64")}`;
}

export function decryptWith(key: Buffer, value: string): string {
  const [version, payload] = value.split(":", 2);
  if (version !== VERSION || !payload) throw new Error("Unknown encrypted value format");
  const raw = Buffer.from(payload, "base64");
  const decipher = createDecipheriv("aes-256-gcm", key, raw.subarray(0, 12));
  decipher.setAuthTag(raw.subarray(12, 28));
  return Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString("utf8");
}

/** A fresh key, for `npm run gen:key`. */
export function generateKey(): string {
  return randomBytes(32).toString("base64");
}
