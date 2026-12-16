"use server";

import { and, count, eq, gt, sql } from "drizzle-orm";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { adminDb } from "@/db";
import { loginAttempts, users } from "@/db/schema";
import { listWorkspaces, safeNextPath } from "@/lib/auth/dal";
import { hashPassword, passwordProblem, verifyPassword } from "@/lib/auth/password";
import { clientIp, createSession, destroySession } from "@/lib/auth/session";
import { createWorkspace } from "@/lib/auth/workspaces";
import type { FormState } from "./form-state";

const MAX_FAILED_LOGINS = 5;
const LOCKOUT_MINUTES = 15;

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
  const { email, password } = parsed.data;
  const ip = clientIp(await headers());

  const [{ failures }] = await adminDb
    .select({ failures: count() })
    .from(loginAttempts)
    .where(
      and(
        eq(loginAttempts.email, email),
        eq(loginAttempts.succeeded, false),
        gt(loginAttempts.createdAt, sql`now() - make_interval(mins => ${LOCKOUT_MINUTES})`),
      ),
    );
  if (failures >= MAX_FAILED_LOGINS) {
    return {
      error: `Sai mật khẩu quá ${MAX_FAILED_LOGINS} lần. Hãy thử lại sau ${LOCKOUT_MINUTES} phút.`,
      values,
    };
  }

  const [user] = await adminDb
    .select({ id: users.id, passwordHash: users.passwordHash })
    .from(users)
    .where(eq(sql`lower(${users.email})`, email))
    .limit(1);

  // verifyPassword runs a full hash even when the user does not exist (no timing leak).
  const ok = await verifyPassword(password, user?.passwordHash);
  await adminDb.insert(loginAttempts).values({ email, ip, succeeded: ok });
  if (!user || !ok) return { error: "Email hoặc mật khẩu không đúng.", values };

  const workspaces = await listWorkspaces(user.id);
  const only = workspaces.length === 1 ? workspaces[0].id : null;
  await createSession(user.id, only);

  redirect(only ? safeNextPath(raw.next) : "/workspaces");
}

export async function logout(): Promise<void> {
  await destroySession();
  redirect("/login");
}

/* ------------------------------------------------------------------ */

function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    out[key] ??= issue.message;
  }
  return out;
}

function isUniqueViolation(err: unknown, constraint: string): boolean {
  // Drizzle wraps the pg error in `cause`.
  for (let e: unknown = err; e && typeof e === "object"; e = (e as { cause?: unknown }).cause) {
    const pg = e as { code?: string; constraint?: string };
    if (pg.code === "23505" && pg.constraint === constraint) return true;
  }
  return false;
}
