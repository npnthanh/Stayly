import "server-only";
import { and, asc, count, desc, eq, gte, ilike, lte, notInArray, or, sql, type SQL } from "drizzle-orm";
import { adminDb } from "@/db";
import { contracts, invoices, memberships, plans, platformAuditLogs, rooms, sessions, tenants, users } from "@/db/schema";
import type { TenantStatus } from "@/lib/workspace-status";
import { requirePlatformAdmin } from "./auth";

/*
 * Cross-workspace reads for Stayly staff, over the owner connection (no RLS).
 * Deliberately limited to counts and account data: nothing here reads renters,
 * ID numbers, contracts' terms or money owed inside a landlord's workspace.
 */

const DAY = 86_400_000;

// Correlated subqueries keyed on the outer row. Written out in full because drizzle
// drops the table name from a column when the outer query has a single table, which
// would make "id" ambiguous inside the subquery.
const TENANT_ID = sql.raw('"tenants"."id"');
const USER_ID = sql.raw('"users"."id"');
const roomCount = sql<number>`(select count(*) from rooms r where r.tenant_id = ${TENANT_ID})`.mapWith(Number);
const propertyCount = sql<number>`(select count(*) from properties p where p.tenant_id = ${TENANT_ID})`.mapWith(Number);
const activeContractCount = sql<number>`(select count(*) from contracts c where c.tenant_id = ${TENANT_ID} and c.status = 'active')`.mapWith(Number);
const ownerName = sql<string | null>`(select u.full_name from memberships m join users u on u.id = m.user_id where m.tenant_id = ${TENANT_ID} and m.role = 'owner' order by m.created_at limit 1)`;
const ownerEmail = sql<string | null>`(select u.email from memberships m join users u on u.id = m.user_id where m.tenant_id = ${TENANT_ID} and m.role = 'owner' order by m.created_at limit 1)`;
const lastLogin = sql<Date | null>`(select max(s.created_at) from sessions s join memberships m on m.user_id = s.user_id where m.tenant_id = ${TENANT_ID})`.mapWith(
  (v) => (v ? new Date(v) : null),
);

export async function overview() {
  await requirePlatformAdmin();
  const now = Date.now();
  const [byStatus, [u], [r], [c], [inv], [new7], [new30], expiring, newest] = await Promise.all([
    adminDb.select({ status: tenants.status, n: count() }).from(tenants).groupBy(tenants.status),
    adminDb.select({ n: count() }).from(users),
    adminDb.select({ n: count() }).from(rooms),
    adminDb.select({ n: count() }).from(contracts).where(eq(contracts.status, "active")),
    adminDb
      .select({ n: count() })
      .from(invoices)
      .where(and(notInArray(invoices.status, ["draft", "void"]), gte(invoices.issuedAt, new Date(now - 30 * DAY)))),
    adminDb.select({ n: count() }).from(tenants).where(gte(tenants.createdAt, new Date(now - 7 * DAY))),
    adminDb.select({ n: count() }).from(tenants).where(gte(tenants.createdAt, new Date(now - 30 * DAY))),
    adminDb
      .select({ id: tenants.id, name: tenants.name, trialEndsAt: tenants.trialEndsAt, ownerEmail })
      .from(tenants)
      .where(and(eq(tenants.status, "trialing"), lte(tenants.trialEndsAt, new Date(now + 7 * DAY))))
      .orderBy(asc(tenants.trialEndsAt))
      .limit(10),
    adminDb
      .select({ id: tenants.id, name: tenants.name, status: tenants.status, createdAt: tenants.createdAt, ownerEmail })
      .from(tenants)
      .orderBy(desc(tenants.createdAt))
      .limit(5),
  ]);

  const statusCounts = Object.fromEntries(byStatus.map((s) => [s.status, s.n])) as Partial<Record<TenantStatus, number>>;
  return {
    statusCounts,
    workspaces: byStatus.reduce((sum, s) => sum + s.n, 0),
    users: u.n,
    rooms: r.n,
    activeContracts: c.n,
    invoices30d: inv.n,
    new7d: new7.n,
    new30d: new30.n,
    expiring,
    newest,
  };
}

export const PAGE_SIZE = 50;

export async function listTenants(opts: { q?: string; status?: TenantStatus; page?: number }) {
  await requirePlatformAdmin();
  const filters: SQL[] = [];
  if (opts.status) filters.push(eq(tenants.status, opts.status));
  const q = opts.q?.trim();
  if (q) {
    const like = `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
    filters.push(
      or(
        ilike(tenants.name, like),
        ilike(tenants.slug, like),
        sql`exists (select 1 from memberships m join users u on u.id = m.user_id where m.tenant_id = ${TENANT_ID} and (u.email ilike ${like} or u.full_name ilike ${like}))`,
      )!,
    );
  }
  const where = filters.length ? and(...filters) : undefined;
  const page = Math.max(1, opts.page ?? 1);

  const [rows, [total]] = await Promise.all([
    adminDb
      .select({
        id: tenants.id,
        name: tenants.name,
        slug: tenants.slug,
        status: tenants.status,
        trialEndsAt: tenants.trialEndsAt,
        createdAt: tenants.createdAt,
        planName: plans.name,
        maxRooms: plans.maxRooms,
        ownerName,
        ownerEmail,
        rooms: roomCount,
        lastLogin,
      })
      .from(tenants)
      .leftJoin(plans, eq(plans.id, tenants.planId))
      .where(where)
      .orderBy(desc(tenants.createdAt))
      .limit(PAGE_SIZE)
      .offset((page - 1) * PAGE_SIZE),
    adminDb.select({ n: count() }).from(tenants).where(where),
  ]);
  return { rows, total: total.n, page };
}

export async function getTenant(id: string) {
  await requirePlatformAdmin();
  const [tenant] = await adminDb
    .select({
      id: tenants.id,
      name: tenants.name,
      slug: tenants.slug,
      status: tenants.status,
      planId: tenants.planId,
      planName: plans.name,
      maxRooms: plans.maxRooms,
      trialEndsAt: tenants.trialEndsAt,
      paidUntil: tenants.paidUntil,
      suspendReason: tenants.suspendReason,
      createdAt: tenants.createdAt,
      properties: propertyCount,
      rooms: roomCount,
      activeContracts: activeContractCount,
      invoices: sql<number>`(select count(*) from invoices i where i.tenant_id = ${TENANT_ID} and i.status <> 'draft')`.mapWith(Number),
      lastInvoiceAt: sql<Date | null>`(select max(i.issued_at) from invoices i where i.tenant_id = ${TENANT_ID})`.mapWith((v) =>
        v ? new Date(v) : null,
      ),
    })
    .from(tenants)
    .leftJoin(plans, eq(plans.id, tenants.planId))
    .where(eq(tenants.id, id))
    .limit(1);
  if (!tenant) return null;

  const [members, history] = await Promise.all([
    adminDb
      .select({
        userId: users.id,
        fullName: users.fullName,
        email: users.email,
        phone: users.phone,
        role: memberships.role,
        joinedAt: memberships.createdAt,
        lastLogin: sql<Date | null>`(select max(s.created_at) from ${sessions} s where s.user_id = ${USER_ID})`.mapWith((v) =>
          v ? new Date(v) : null,
        ),
      })
      .from(memberships)
      .innerJoin(users, eq(users.id, memberships.userId))
      .where(eq(memberships.tenantId, id))
      .orderBy(asc(memberships.createdAt)),
    adminLog({ tenantId: id, limit: 50 }),
  ]);
  return { tenant, members, history };
}

export async function planOptions() {
  await requirePlatformAdmin();
  return adminDb
    .select({ id: plans.id, name: plans.name, maxRooms: plans.maxRooms, priceMonthly: plans.priceMonthly, isActive: plans.isActive })
    .from(plans)
    .orderBy(asc(plans.priceMonthly));
}

/** Platform audit entries, newest first; for one workspace when tenantId is given. */
export async function adminLog(opts: { tenantId?: string; limit?: number } = {}) {
  await requirePlatformAdmin();
  return adminDb
    .select({
      id: platformAuditLogs.id,
      action: platformAuditLogs.action,
      data: platformAuditLogs.data,
      createdAt: platformAuditLogs.createdAt,
      tenantId: platformAuditLogs.tenantId,
      tenantName: tenants.name,
      actorName: users.fullName,
      actorEmail: users.email,
    })
    .from(platformAuditLogs)
    .leftJoin(users, eq(users.id, platformAuditLogs.actorUserId))
    .leftJoin(tenants, eq(tenants.id, platformAuditLogs.tenantId))
    .where(opts.tenantId ? eq(platformAuditLogs.tenantId, opts.tenantId) : undefined)
    .orderBy(desc(platformAuditLogs.createdAt))
    .limit(opts.limit ?? 100);
}
