import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { and, eq, gt, sql } from "drizzle-orm";
import { cookies, headers } from "next/headers";
import { cache } from "react";
import { adminDb } from "@/db";
import { sessions, users } from "@/db/schema";

import { ADMIN_SESSION_COOKIE, SESSION_COOKIE } from "./cookies";

export type SessionScope = (typeof sessions.$inferSelect)["scope"];

/**
 * Each area keeps its own cookie. The admin cookie is sent only to /admin and
 * lasts a working day, so a forgotten admin login does not linger for a month.
 */
const AREA: Record<SessionScope, { cookie: string; path: string; ttlMs: number }> = {
  app: { cookie: SESSION_COOKIE, path: "/", ttlMs: 30 * 86_400_000 },
  admin: { cookie: ADMIN_SESSION_COOKIE, path: "/admin", ttlMs: 12 * 3_600_000 },
};

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function clientIp(h: Headers): string | null {
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || null;
}

/** Creates a session row and sets the cookie. Call only from Server Actions or Route Handlers. */
export async function createSession(
  userId: string,
  activeTenantId: string | null,
  scope: SessionScope = "app",
): Promise<void> {
  const area = AREA[scope];
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + area.ttlMs);
  const h = await headers();

  await adminDb.insert(sessions).values({
    tokenHash: hashToken(token),
    userId,
    scope,
    activeTenantId,
    expiresAt,
    userAgent: h.get("user-agent")?.slice(0, 300) ?? null,
    ip: clientIp(h),
  });

  (await cookies()).set(area.cookie, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: area.path,
    expires: expiresAt,
  });
}

export type Session = {
  sessionId: string;
  activeTenantId: string | null;
  user: { id: string; email: string; fullName: string; termsVersion: string | null };
};

async function readSession(scope: SessionScope): Promise<Session | null> {
  const token = (await cookies()).get(AREA[scope].cookie)?.value;
  if (!token) return null;

  const [row] = await adminDb
    .select({
      sessionId: sessions.id,
      activeTenantId: sessions.activeTenantId,
      id: users.id,
      email: users.email,
      fullName: users.fullName,
      termsVersion: users.termsVersion,
    })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    // The scope check keeps a token from one area from working in the other.
    .where(and(eq(sessions.tokenHash, hashToken(token)), eq(sessions.scope, scope), gt(sessions.expiresAt, sql`now()`)))
    .limit(1);

  if (!row) return null;
  return {
    sessionId: row.sessionId,
    activeTenantId: row.activeTenantId,
    user: { id: row.id, email: row.email, fullName: row.fullName, termsVersion: row.termsVersion },
  };
}

/** Current landlord-area session, or null. Memoized per request. */
export const getSession = cache(() => readSession("app"));

/** Current admin-area session, or null. Does not check admin rights: see requirePlatformAdmin. */
export const getAdminSession = cache(() => readSession("admin"));

export async function setActiveTenant(sessionId: string, tenantId: string): Promise<void> {
  await adminDb.update(sessions).set({ activeTenantId: tenantId }).where(eq(sessions.id, sessionId));
}

/** Deletes the area's session row and cookie. Call only from Server Actions or Route Handlers. */
export async function destroySession(scope: SessionScope = "app"): Promise<void> {
  const { cookie, path } = AREA[scope];
  const store = await cookies();
  const token = store.get(cookie)?.value;
  if (token) await adminDb.delete(sessions).where(eq(sessions.tokenHash, hashToken(token)));
  store.delete({ name: cookie, path });
}
