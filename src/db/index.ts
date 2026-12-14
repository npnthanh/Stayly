import "server-only";
import { env } from "@/env";
import { createDb, withTenant as withTenantOn, type DB, type TenantContext, type Tx } from "./client";

export type { DB, TenantContext, Tx };
export * as schema from "./schema";

// Keep one pool per process; Next dev reloads modules on every change.
const g = globalThis as unknown as { __staylyDb?: DB; __staylyAdminDb?: DB };

/**
 * App connection (role stayly_app, RLS enforced). Never query it directly:
 * go through withTenant() so every query is scoped to one workspace.
 */
const appDb: DB = (g.__staylyDb ??= createDb(env.DATABASE_URL).db);

/**
 * Owner connection, bypasses RLS. Only for work that is cross-tenant by nature:
 * signup, login (finding a user's workspaces), routing bank webhooks to a tenant,
 * public invoice pages looked up by token, Stayly's own billing and cron fan-out.
 */
export const adminDb: DB = (g.__staylyAdminDb ??= createDb(env.DATABASE_ADMIN_URL, 5).db);

export function withTenant<T>(ctx: TenantContext, fn: (tx: Tx) => Promise<T>): Promise<T> {
  return withTenantOn(appDb, ctx, fn);
}
