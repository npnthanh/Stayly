import { sql } from "drizzle-orm";
import {
  bigint,
  pgPolicy,
  pgRole,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

/**
 * Role the web app connects as. It is NOT the table owner and has no BYPASSRLS,
 * so every query it runs is filtered by the policies below.
 * Created by db/init.sql, so drizzle-kit must not try to create it.
 */
export const appRole = pgRole("stayly_app").existing();

/** Tenant of the current transaction, set by withTenant() via set_config(..., true). */
export const currentTenantId = sql`nullif(current_setting('app.tenant_id', true), '')::uuid`;
/** User of the current transaction (may be empty for system jobs). */
export const currentUserId = sql`nullif(current_setting('app.user_id', true), '')::uuid`;

/** Standard policy: rows are visible and writable only inside their own tenant. */
export const tenantIsolation = (table: string) =>
  pgPolicy(`${table}_tenant_isolation`, {
    as: "permissive",
    for: "all",
    to: appRole,
    using: sql`tenant_id = ${currentTenantId}`,
    withCheck: sql`tenant_id = ${currentTenantId}`,
  });

export const id = () => uuid().primaryKey().defaultRandom();

/** Money in Vietnamese đồng. VND has no minor unit, so whole numbers are exact. */
export const money = () => bigint({ mode: "number" });

export const timestamps = {
  createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp({ withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
};
