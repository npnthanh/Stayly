import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { and, eq, gt, sql } from "drizzle-orm";
import { cookies, headers } from "next/headers";
import { cache } from "react";
import { adminDb } from "@/db";
import { sessions, users } from "@/db/schema";

export const SESSION_COOKIE = "stayly_session";
const SESSION_DAYS = 30;

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function clientIp(h: Headers): string | null {
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || null;
}

/** Creates a session row and sets the cookie. Call only from Server Actions or Route Handlers. */
export async function createSession(userId: string, activeTenantId: string | null): Promise<void> {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86_400_000);
  const h = await headers();

  await adminDb.insert(sessions).values({
    tokenHash: hashToken(token),
    userId,
    activeTenantId,
    expiresAt,
    userAgent: h.get("user-agent")?.slice(0, 300) ?? null,
    ip: clientIp(h),
  });

  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

export type Session = {
  sessionId: string;
  activeTenantId: string | null;
  user: { id: string; email: string; fullName: string };
};

/** Current session, or null. Memoized per request. */
export const getSession = cache(async (): Promise<Session | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const [row] = await adminDb
    .select({
      sessionId: sessions.id,
      activeTenantId: sessions.activeTenantId,
      id: users.id,
      email: users.email,
      fullName: users.fullName,
    })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(and(eq(sessions.tokenHash, hashToken(token)), gt(sessions.expiresAt, sql`now()`)))
    .limit(1);

  if (!row) return null;
  return {
    sessionId: row.sessionId,
    activeTenantId: row.activeTenantId,
    user: { id: row.id, email: row.email, fullName: row.fullName },
  };
});

export async function setActiveTenant(sessionId: string, tenantId: string): Promise<void> {
  await adminDb.update(sessions).set({ activeTenantId: tenantId }).where(eq(sessions.id, sessionId));
}

/** Deletes the session row and the cookie. Call only from Server Actions or Route Handlers. */
export async function destroySession(): Promise<void> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) await adminDb.delete(sessions).where(eq(sessions.tokenHash, hashToken(token)));
  store.delete(SESSION_COOKIE);
}
