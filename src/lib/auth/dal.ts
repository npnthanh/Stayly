import "server-only";
import * as Sentry from "@sentry/nextjs";
import { and, asc, eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { cache } from "react";
import { adminDb, withTenant, type Tx } from "@/db";
import { memberships, tenants } from "@/db/schema";
import { TERMS_VERSION } from "@/lib/legal";
import { isBillingLocked, isLocked } from "@/lib/workspace-status";
import { getSession, type Session } from "./session";

/**
 * Data Access Layer: the only place pages and actions get the current user and
 * workspace from. Every check runs on the server, on every request.
 */

export type Workspace = {
  id: string;
  name: string;
  slug: string;
  status: (typeof tenants.$inferSelect)["status"];
  /** "billing" when locked for non-payment (paying unlocks it). */
  suspendReason: string | null;
  role: (typeof memberships.$inferSelect)["role"];
};

/**
 * Logged-in session, or redirect to /login. Accounts that have not accepted the current
 * Terms and Privacy Policy are sent to /accept-terms first.
 */
export async function requireSession(): Promise<Session> {
  const session = await getSession();
  if (!session) redirect("/login");
  Sentry.setUser({ id: session.user.id });
  if (session.user.termsVersion !== TERMS_VERSION) redirect("/accept-terms");
  return session;
}

/** Workspaces the user belongs to. Cross-tenant by nature, so it uses the admin connection. */
export async function listWorkspaces(userId: string): Promise<Workspace[]> {
  return adminDb
    .select({ id: tenants.id, name: tenants.name, slug: tenants.slug, status: tenants.status, suspendReason: tenants.suspendReason, role: memberships.role })
    .from(memberships)
    .innerJoin(tenants, eq(tenants.id, memberships.tenantId))
    .where(eq(memberships.userId, userId))
    .orderBy(asc(tenants.name));
}

/** The user's membership in one workspace, or null if they are not a member. */
export async function findMembership(userId: string, tenantId: string): Promise<Workspace | null> {
  const [row] = await adminDb
    .select({ id: tenants.id, name: tenants.name, slug: tenants.slug, status: tenants.status, suspendReason: tenants.suspendReason, role: memberships.role })
    .from(memberships)
    .innerJoin(tenants, eq(tenants.id, memberships.tenantId))
    .where(and(eq(memberships.userId, userId), eq(memberships.tenantId, tenantId)))
    .limit(1);
  return row ?? null;
}

/**
 * Session plus its active workspace. Membership and the workspace's status are
 * re-checked on every request, so removing someone or locking a workspace takes
 * effect immediately. Redirects to /login or /workspaces when either is missing
 * or the workspace is locked (suspended or cancelled by Stayly).
 */
export const requireWorkspace = cache(async (): Promise<{ session: Session; workspace: Workspace }> => {
  const session = await requireSession();
  if (!session.activeTenantId) redirect("/workspaces");

  const workspace = await findMembership(session.user.id, session.activeTenantId);
  if (!workspace) redirect("/workspaces");
  if (isLocked(workspace.status)) redirect(isBillingLocked(workspace) ? "/app/billing" : "/workspaces");

  return { session, workspace };
});

/**
 * Like requireWorkspace, but also lets a workspace locked for non-payment through, so
 * its members can see why and its owner can pay. Only the billing page and the app
 * shell use it; everything else stays closed until the plan is renewed.
 */
export const requireWorkspaceForBilling = cache(async (): Promise<{ session: Session; workspace: Workspace }> => {
  const session = await requireSession();
  if (!session.activeTenantId) redirect("/workspaces");
  const workspace = await findMembership(session.user.id, session.activeTenantId);
  if (!workspace) redirect("/workspaces");
  if (isLocked(workspace.status) && !isBillingLocked(workspace)) redirect("/workspaces");
  return { session, workspace };
});

/** Run queries inside the current workspace, with RLS enforced by the database. */
export async function tenantQuery<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
  const { session, workspace } = await requireWorkspace();
  return withTenant({ tenantId: workspace.id, userId: session.user.id }, fn);
}

/** Only these roles may continue; others get sent back to the dashboard. */
export async function requireRole(...roles: Workspace["role"][]) {
  const ctx = await requireWorkspace();
  if (!roles.includes(ctx.workspace.role)) redirect("/app");
  return ctx;
}

/** Accepts only same-site relative paths, to prevent open redirects via ?next=. */
export function safeNextPath(next: unknown, fallback = "/app"): string {
  if (typeof next !== "string" || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) {
    return fallback;
  }
  return next;
}
