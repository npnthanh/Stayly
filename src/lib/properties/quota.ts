import "server-only";
import { count, eq, sql } from "drizzle-orm";
import type { Tx } from "@/db";
import { plans, rooms, tenants } from "@/db/schema";

/** Raised inside the transaction so the rooms just inserted are rolled back. */
export class RoomLimitError extends Error {
  constructor(
    readonly planName: string,
    readonly maxRooms: number,
    readonly total: number,
  ) {
    super(`Gói ${planName} cho tối đa ${maxRooms} phòng; thêm thì workspace sẽ có ${total} phòng. Liên hệ Stayly để nâng gói.`);
  }
}

/**
 * Serializes room creation per workspace. Call before inserting rooms, then
 * enforceRoomLimit() after, in the same tenant transaction.
 */
export async function lockRooms(tx: Tx, tenantId: string): Promise<void> {
  await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${"rooms:" + tenantId}, 0))`);
}

/** Throws RoomLimitError when the workspace now holds more rooms than its plan allows. */
export async function enforceRoomLimit(tx: Tx, tenantId: string): Promise<void> {
  const [plan] = await tx
    .select({ name: plans.name, maxRooms: plans.maxRooms })
    .from(tenants)
    .innerJoin(plans, eq(plans.id, tenants.planId))
    .where(eq(tenants.id, tenantId));
  // No plan, or an unlimited one: nothing to enforce.
  if (!plan || plan.maxRooms === null) return;
  const [{ n }] = await tx.select({ n: count() }).from(rooms).where(eq(rooms.tenantId, tenantId));
  if (n > plan.maxRooms) throw new RoomLimitError(plan.name, plan.maxRooms, n);
}
