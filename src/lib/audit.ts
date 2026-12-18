import "server-only";
import type { Tx } from "@/db";
import { auditLogs } from "@/db/schema";

/**
 * Appends to audit_logs inside the caller's tenant transaction (RLS allows insert and
 * select only, so entries cannot be edited or deleted from the app). A null actor means
 * a Stayly background job.
 */
export async function audit(
  tx: Tx,
  entry: { tenantId: string; actorUserId: string | null; action: string; entity: string; entityId?: string; data?: unknown },
): Promise<void> {
  await tx.insert(auditLogs).values({
    tenantId: entry.tenantId,
    actorUserId: entry.actorUserId,
    action: entry.action,
    entity: entry.entity,
    entityId: entry.entityId ?? null,
    data: entry.data ?? null,
  });
}
