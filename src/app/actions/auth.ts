"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { adminDb } from "@/db";
import { users } from "@/db/schema";
import { listWorkspaces, safeNextPath } from "@/lib/auth/dal";
import { checkCredentials } from "@/lib/auth/credentials";
import { hashPassword, passwordProblem } from "@/lib/auth/password";
import { createSession, destroySession } from "@/lib/auth/session";
import { createWorkspace } from "@/lib/auth/workspaces";
import { isUniqueViolation } from "@/lib/db-errors";
import { zodFieldErrors as fieldErrors } from "@/lib/forms";
import type { FormState } from "./form-state";

const signupSchema = z.object({
  fullName: z.string().trim().min(2, "Nhập họ tên của bạn.").max(100),
  email: z.email("Email không hợp lệ.").trim().toLowerCase(),
  password: z.string().superRefine((v, ctx) => {
    const problem = passwordProblem(v);
    if (problem) ctx.addIssue({ code: "custom", message: problem });
  }),
  workspaceName: z.string().trim().min(2, "Nhập tên nhà trọ hoặc công ty.").max(100),
});

export async function signup(_prev: FormState, formData: FormData): Promise<FormState> {
  const raw = Object.fromEntries(formData) as Record<string, string>;
  const values = { fullName: raw.fullName ?? "", email: raw.email ?? "", workspaceName: raw.workspaceName ?? "" };

  // Normalize before validating, since z.email() checks the raw value.
  const parsed = signupSchema.safeParse({ ...raw, email: (raw.email ?? "").trim().toLowerCase() });
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error), values };
  const { fullName, email, password, workspaceName } = parsed.data;

  const passwordHash = await hashPassword(password);
  let result: { userId: string; tenantId: string };
  try {
    result = await adminDb.transaction(async (tx) => {
      const [user] = await tx.insert(users).values({ email, fullName, passwordHash }).returning({ id: users.id });
      const tenant = await createWorkspace(tx, { name: workspaceName, ownerUserId: user.id });
      return { userId: user.id, tenantId: tenant.id };
    });
  } catch (err) {
    if (isUniqueViolation(err, "users_email_lower_idx")) {
      return { fieldErrors: { email: "Email này đã có tài khoản. Hãy đăng nhập." }, values };
    }
    throw err;
  }

  await createSession(result.userId, result.tenantId);
  redirect("/app");
}

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().min(1, "Nhập email."),
  password: z.string().min(1, "Nhập mật khẩu."),
});

export async function login(_prev: FormState, formData: FormData): Promise<FormState> {
  const raw = Object.fromEntries(formData) as Record<string, string>;
  const values = { email: raw.email ?? "" };
  const parsed = loginSchema.safeParse(raw);
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error), values };
  const checked = await checkCredentials(parsed.data.email, parsed.data.password);
  if ("error" in checked) return { error: checked.error, values };

  const workspaces = await listWorkspaces(checked.userId);
  const only = workspaces.length === 1 ? workspaces[0].id : null;
  await createSession(checked.userId, only);

  redirect(only ? safeNextPath(raw.next) : "/workspaces");
}

export async function logout(): Promise<void> {
  await destroySession();
  redirect("/login");
}
