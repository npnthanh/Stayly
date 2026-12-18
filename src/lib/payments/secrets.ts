import "server-only";
import { env } from "@/env";
import { decryptWith, encryptWith, parseKey } from "@/lib/crypto";

/** Webhook secrets are stored AES-256-GCM encrypted with DATA_ENCRYPTION_KEY. */
let cachedKey: Buffer | null | undefined;
function key(): Buffer {
  if (cachedKey === undefined) cachedKey = env.DATA_ENCRYPTION_KEY ? parseKey(env.DATA_ENCRYPTION_KEY) : null;
  if (!cachedKey) throw new Error("DATA_ENCRYPTION_KEY is not set");
  return cachedKey;
}

export const canStoreSecrets = () => Boolean(env.DATA_ENCRYPTION_KEY);
export const encryptSecret = (plain: string) => encryptWith(key(), plain);
export const decryptSecret = (value: string) => decryptWith(key(), value);
