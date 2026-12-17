import "server-only";
import { eq } from "drizzle-orm";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { adminDb } from "@/db";
import { platformAdmins } from "@/db/schema";
import { getSession, type Session } from "@/lib/auth/session";

/**
 * Stayly's own staff, separate from workspace roles (owner/manager/staff are roles
 * inside one landlord's workspace). Admins are added only with `npm run admin`.
 */
export const isPlatformAdmin = cache(async (userId: string): Promise<boolean> => {
  const [row] = await adminDb
    .select({ userId: platformAdmins.userId })
    .from(platformAdmins)
    .where(eq(platformAdmins.userId, userId))
    .limit(1);
  return Boolean(row);
});

/**
 * Session of a platform admin. Visitors without a session go to /login; everyone
 * else gets a 404, so the admin area does not reveal that it exists.
 * Checked on every request by every admin query and action, not only by the layout.
 */
export const requirePlatformAdmin = cache(async (): Promise<Session> => {
  const session = await getSession();
  if (!session) redirect("/login?next=/admin");
  if (!(await isPlatformAdmin(session.user.id))) notFound();
  return session;
});
