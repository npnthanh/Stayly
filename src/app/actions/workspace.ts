"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { adminDb } from "@/db";
import { findMembership, requireSession } from "@/lib/auth/dal";
import { setActiveTenant } from "@/lib/auth/session";
import { createWorkspace as insertWorkspace } from "@/lib/auth/workspaces";
import { isBillingLocked, isLocked } from "@/lib/workspace-status";
import type { FormState } from "./form-state";

/** Switch the session to another workspace the user belongs to. */
export async function selectWorkspace(formData: FormData): Promise<void> {
  const session = await requireSession();
  const tenantId = z.uuid().safeParse(formData.get("tenantId"));
  if (!tenantId.success) redirect("/workspaces");

  // Never trust the submitted id: it must be one of the user's own workspaces.
  const membership = await findMembership(session.user.id, tenantId.data);
  if (!membership || (isLocked(membership.status) && !isBillingLocked(membership))) redirect("/workspaces");

  await setActiveTenant(session.sessionId, membership.id);
  redirect(isBillingLocked(membership) ? "/app/billing" : "/app");
}

const createSchema = z.object({
  name: z.string().trim().min(2, "Nhập tên nhà trọ hoặc công ty.").max(100),
});

export async function createWorkspace(_prev: FormState, formData: FormData): Promise<FormState> {
  const session = await requireSession();
  const parsed = createSchema.safeParse({ name: formData.get("name") ?? "" });
  if (!parsed.success) {
    return { fieldErrors: { name: parsed.error.issues[0].message }, values: { name: String(formData.get("name") ?? "") } };
  }

  const tenant = await adminDb.transaction((tx) =>
    insertWorkspace(tx, { name: parsed.data.name, ownerUserId: session.user.id }),
  );
  await setActiveTenant(session.sessionId, tenant.id);
  return { message: `Đã tạo không gian ${parsed.data.name}.`, redirectTo: "/app" };
}
