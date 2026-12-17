import "server-only";
import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { cache } from "react";
import { adminDb } from "@/db";
import { platformAdmins } from "@/db/schema";
import { getAdminSession, type Session } from "@/lib/auth/session";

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
 * Admin-area session of a current platform admin, or redirect to /admin/login.
 * The admin area has its own login: a landlord session never counts here.
 * Admin rights are re-checked on every request, so revoking takes effect at once.
 * Called by every admin query and action, not only by the layout.
 */
export const requirePlatformAdmin = cache(async (): Promise<Session> => {
  const session = await getAdminSession();
  if (!session || !(await isPlatformAdmin(session.user.id))) redirect("/admin/login");
  return session;
});
