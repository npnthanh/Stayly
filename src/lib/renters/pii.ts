import "server-only";
import { env } from "@/env";
import { decryptWith, encryptWith, parseKey } from "@/lib/crypto";

let cachedKey: Buffer | null | undefined;
function key(): Buffer | null {
  if (cachedKey === undefined) cachedKey = env.DATA_ENCRYPTION_KEY ? parseKey(env.DATA_ENCRYPTION_KEY) : null;
  return cachedKey;
}

/** Whether CCCD numbers can be stored. Without a key the field is hidden, never stored in clear. */
export function canStoreIdNumbers(): boolean {
  return key() !== null;
}

export function encryptIdNumber(idNumber: string): { idNumberEncrypted: string; idNumberLast4: string } {
  const k = key();
  if (!k) throw new Error("DATA_ENCRYPTION_KEY is not set; refusing to store CCCD numbers");
  return { idNumberEncrypted: encryptWith(k, idNumber), idNumberLast4: idNumber.slice(-4) };
}

export function decryptIdNumber(encrypted: string): string {
  const k = key();
  if (!k) throw new Error("DATA_ENCRYPTION_KEY is not set");
  return decryptWith(k, encrypted);
}
