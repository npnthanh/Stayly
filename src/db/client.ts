import { sql } from "drizzle-orm";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

/**
 * Framework-free DB helpers. Safe to import from scripts and tests.
 * App code should import from "@/db" instead, which holds the shared pools.
 */

export type DB = NodePgDatabase<typeof schema>;
export type Tx = Parameters<Parameters<DB["transaction"]>[0]>[0];

export function createDb(connectionString: string, max = 10): { db: DB; pool: Pool } {
  const pool = new Pool({ connectionString, max });
  return { db: drizzle(pool, { schema, casing: "snake_case" }), pool };
}

export interface TenantContext {
  tenantId: string;
  /** Logged-in user; omit for background jobs acting for the tenant. */
  userId?: string | null;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Runs `fn` in a transaction scoped to one tenant. Row-Level Security reads the
 * tenant from `app.tenant_id`, which is set with is_local = true so it is cleared
 * when the transaction ends and never leaks to the next user of the pooled connection.
 *
 * Use this with the app connection (role stayly_app). With the owner connection
 * RLS does not apply at all.
 */
export async function withTenant<T>(db: DB, ctx: TenantContext, fn: (tx: Tx) => Promise<T>): Promise<T> {
  if (!UUID_RE.test(ctx.tenantId)) throw new Error("withTenant: invalid tenantId");
  if (ctx.userId && !UUID_RE.test(ctx.userId)) throw new Error("withTenant: invalid userId");

  return db.transaction(async (tx) => {
    await tx.execute(
      sql`select set_config('app.tenant_id', ${ctx.tenantId}, true), set_config('app.user_id', ${ctx.userId ?? ""}, true)`,
    );
    return fn(tx);
  });
}
