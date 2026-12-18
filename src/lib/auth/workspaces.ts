import "server-only";
import { randomBytes } from "node:crypto";
import { and, eq, inArray } from "drizzle-orm";
import type { Tx } from "@/db";
import { memberships, plans, tenants } from "@/db/schema";
import { RESERVED_SLUGS, slugify } from "./slug";

const TRIAL_DAYS = 14;

/**
 * Creates a workspace with `ownerUserId` as owner, inside the caller's transaction
 * (admin connection: a new tenant has no RLS context yet).
 */
export async function createWorkspace(tx: Tx, input: { name: string; ownerUserId: string }) {
  const slug = await availableSlug(tx, slugify(input.name));
  // One free trial per person: further workspaces of an owner start on the free plan.
  const [owned] = await tx
    .select({ id: memberships.id })
    .from(memberships)
    .where(and(eq(memberships.userId, input.ownerUserId), eq(memberships.role, "owner")))
    .limit(1);
  const trial = !owned;
  const [plan] = await tx
    .select({ id: plans.id })
    .from(plans)
    .where(eq(plans.code, trial ? "starter" : "free"))
    .limit(1);

  const [tenant] = await tx
    .insert(tenants)
    .values({
      name: input.name,
      slug,
      status: trial ? "trialing" : "active",
      planId: plan?.id ?? null,
      trialEndsAt: trial ? new Date(Date.now() + TRIAL_DAYS * 86_400_000) : null,
      settings: { invoiceRoundingStep: 1000, defaultPaymentDueDays: 5 },
    })
    .returning({ id: tenants.id, name: tenants.name, slug: tenants.slug });

  await tx.insert(memberships).values({ tenantId: tenant.id, userId: input.ownerUserId, role: "owner" });
  return tenant;
}

async function availableSlug(tx: Tx, base: string): Promise<string> {
  const candidates = [base, ...Array.from({ length: 5 }, () => `${base.slice(0, 35)}-${randomBytes(3).toString("hex")}`)];
  const taken = new Set(
    (await tx.select({ slug: tenants.slug }).from(tenants).where(inArray(tenants.slug, candidates))).map((r) => r.slug),
  );
  const free = candidates.find((c) => !taken.has(c) && !RESERVED_SLUGS.has(c));
  if (!free) throw new Error("Could not find a free workspace slug");
  return free;
}
