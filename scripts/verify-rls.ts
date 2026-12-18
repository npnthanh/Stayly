/**
 * Proves tenant isolation against a real database:
 * creates two throwaway tenants, then tries to read and write across them
 * through the app role. Exits non-zero if any check fails.
 *   npm run db:verify-rls
 */
import { randomUUID } from "node:crypto";
import { eq, inArray } from "drizzle-orm";
import { createDb, withTenant } from "../src/db/client";
import * as s from "../src/db/schema";

const admin = createDb(process.env.DATABASE_ADMIN_URL!, 1);
const app = createDb(process.env.DATABASE_URL!, 1);

let failures = 0;
async function check(name: string, fn: () => Promise<boolean>) {
  try {
    const ok = await fn();
    console.log(`${ok ? "PASS" : "FAIL"}  ${name}`);
    if (!ok) failures++;
  } catch (err) {
    console.log(`FAIL  ${name}\n      ${(err as Error).message}`);
    failures++;
  }
}
async function rejects(fn: () => Promise<unknown>): Promise<boolean> {
  try {
    await fn();
    return false;
  } catch {
    return true;
  }
}

async function main() {
  const suffix = randomUUID().slice(0, 8);
  const [a, b] = await admin.db
    .insert(s.tenants)
    .values([
      { name: "RLS test A", slug: `rls-a-${suffix}` },
      { name: "RLS test B", slug: `rls-b-${suffix}` },
    ])
    .returning();
  const [propA, propB] = await admin.db
    .insert(s.properties)
    .values([
      { tenantId: a.id, name: "House A" },
      { tenantId: b.id, name: "House B" },
    ])
    .returning();

  try {
    await check("app role sees nothing without a tenant context", async () => {
      const rows = await app.db.select().from(s.properties).where(inArray(s.properties.id, [propA.id, propB.id]));
      return rows.length === 0;
    });

    await check("tenant A sees only its own property", async () => {
      const rows = await withTenant(app.db, { tenantId: a.id }, (tx) =>
        tx.select().from(s.properties).where(inArray(s.properties.id, [propA.id, propB.id])),
      );
      return rows.length === 1 && rows[0].id === propA.id;
    });

    await check("tenant A sees only its own workspace row", async () => {
      const rows = await withTenant(app.db, { tenantId: a.id }, (tx) => tx.select().from(s.tenants));
      return rows.length === 1 && rows[0].id === a.id;
    });

    await check("tenant A cannot update tenant B's property", async () => {
      const rows = await withTenant(app.db, { tenantId: a.id }, (tx) =>
        tx.update(s.properties).set({ name: "hacked" }).where(eq(s.properties.id, propB.id)).returning(),
      );
      const [after] = await admin.db.select().from(s.properties).where(eq(s.properties.id, propB.id));
      return rows.length === 0 && after.name === "House B";
    });

    await check("tenant A cannot insert rows stamped with tenant B", async () =>
      rejects(() =>
        withTenant(app.db, { tenantId: a.id }, (tx) => tx.insert(s.properties).values({ tenantId: b.id, name: "x" })),
      ),
    );

    await check("tenant A cannot attach a room to tenant B's property (composite FK)", async () =>
      rejects(() =>
        withTenant(app.db, { tenantId: a.id }, (tx) =>
          tx.insert(s.rooms).values({ tenantId: a.id, propertyId: propB.id, code: "X1", baseRent: 1 }),
        ),
      ),
    );

    await check("tenant A can create a room in its own property", async () => {
      const rows = await withTenant(app.db, { tenantId: a.id }, (tx) =>
        tx.insert(s.rooms).values({ tenantId: a.id, propertyId: propA.id, code: "A1", baseRent: 1 }).returning(),
      );
      return rows.length === 1;
    });

    await check("tenant context does not leak to the next query on the pooled connection", async () => {
      await withTenant(app.db, { tenantId: a.id }, async () => undefined);
      const rows = await app.db.select().from(s.properties).where(eq(s.properties.id, propA.id));
      return rows.length === 0;
    });

    // A new tenant-owned table without RLS (or without a policy for the app) would leak.
    await check("every table with tenant_id has RLS on and a tenant policy", async () => {
      const { rows } = await admin.pool.query<{ table_name: string }>(`
        select c.table_name from information_schema.columns c
        join pg_class t on t.relname = c.table_name and t.relnamespace = 'public'::regnamespace
        where c.table_schema = 'public' and c.column_name = 'tenant_id'
          and (not t.relrowsecurity
               or (c.table_name not in ('platform_audit_logs')
                   and not exists (select 1 from pg_policies p where p.schemaname = 'public' and p.tablename = c.table_name)))`);
      if (rows.length) console.log(`      missing: ${rows.map((r) => r.table_name).join(", ")}`);
      return rows.length === 0;
    });

    await check("app role cannot change its own plan, status or paid-until", async () =>
      rejects(() =>
        withTenant(app.db, { tenantId: a.id }, (tx) =>
          tx.update(s.tenants).set({ status: "active", paidUntil: new Date("2099-01-01") }).where(eq(s.tenants.id, a.id)),
        ),
      ),
    );

    await check("app role can still save its own settings", async () => {
      await withTenant(app.db, { tenantId: a.id }, (tx) => tx.update(s.tenants).set({ settings: { invoiceRoundingStep: 1000 } }).where(eq(s.tenants.id, a.id)));
      return true;
    });

    await check("app role cannot read Stayly's own payments", async () => {
      const rows = await withTenant(app.db, { tenantId: a.id }, (tx) => tx.select().from(s.staylyPayments).limit(1));
      return rows.length === 0;
    });

    await check("app role cannot modify plans", async () =>
      rejects(() =>
        withTenant(app.db, { tenantId: a.id }, async (tx) => {
          const r = await tx.insert(s.plans).values({ code: `hack-${suffix}`, name: "x", priceMonthly: 0 }).returning();
          if (r.length) throw new Error("insert succeeded"); // should never get here
        }),
      ),
    );

    await check("app role cannot read password reset links or sessions", async () => {
      const [resets, sess] = await withTenant(app.db, { tenantId: a.id }, (tx) =>
        Promise.all([tx.select().from(s.passwordResets).limit(1), tx.select().from(s.sessions).limit(1)]),
      );
      return resets.length === 0 && sess.length === 0;
    });

    // Stayly admin tables: no policy, so the app role can neither read nor write them.
    const [staff] = await admin.db
      .insert(s.users)
      .values({ email: `rls-admin-${suffix}@example.test`, fullName: "RLS admin" })
      .returning({ id: s.users.id });
    try {
      await check("app role cannot make anyone a Stayly admin", async () =>
        rejects(() => withTenant(app.db, { tenantId: a.id, userId: staff.id }, (tx) => tx.insert(s.platformAdmins).values({ userId: staff.id }))),
      );
      await admin.db.insert(s.platformAdmins).values({ userId: staff.id });
      await admin.db.insert(s.platformAuditLogs).values({ tenantId: a.id, action: "rls.test" });
      await check("app role cannot see Stayly admins or their log", async () => {
        const [admins, log] = await withTenant(app.db, { tenantId: a.id, userId: staff.id }, (tx) =>
          Promise.all([
            tx.select().from(s.platformAdmins),
            tx.select().from(s.platformAuditLogs).where(eq(s.platformAuditLogs.tenantId, a.id)),
          ]),
        );
        return admins.length === 0 && log.length === 0;
      });
      await check("app role cannot write the Stayly admin log", async () =>
        rejects(() => withTenant(app.db, { tenantId: a.id }, (tx) => tx.insert(s.platformAuditLogs).values({ tenantId: a.id, action: "x" }))),
      );
    } finally {
      await admin.db.delete(s.platformAuditLogs).where(eq(s.platformAuditLogs.tenantId, a.id));
      await admin.db.delete(s.users).where(eq(s.users.id, staff.id));
    }
  } finally {
    await admin.db.delete(s.tenants).where(inArray(s.tenants.id, [a.id, b.id]));
  }

  console.log(failures ? `\n${failures} check(s) failed.` : "\nAll RLS checks passed.");
  process.exitCode = failures ? 1 : 0;
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await admin.pool.end();
    await app.pool.end();
  });
