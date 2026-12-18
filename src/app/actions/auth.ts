"use server";

import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { z } from "zod";
import { adminDb } from "@/db";
import { users } from "@/db/schema";
import { listWorkspaces, safeNextPath } from "@/lib/auth/dal";
import { checkCredentials } from "@/lib/auth/credentials";
import { hashPassword, passwordProblem } from "@/lib/auth/password";
import { createSession, destroySession, getSession } from "@/lib/auth/session";
import { createWorkspace } from "@/lib/auth/workspaces";
import { isUniqueViolation } from "@/lib/db-errors";
import { zodFieldErrors as fieldErrors } from "@/lib/forms";
import { TERMS_VERSION } from "@/lib/legal";
import type { FormState } from "./form-state";

const signupSchema = z.object({
  fullName: z.string().trim().min(2, "Nhập họ tên của bạn.").max(100),
  email: z.email("Email không hợp lệ.").trim().toLowerCase(),
  password: z.string().superRefine((v, ctx) => {
    const problem = passwordProblem(v);
    if (problem) ctx.addIssue({ code: "custom", message: problem });
  }),
  workspaceName: z.string().trim().min(2, "Nhập tên nhà trọ hoặc công ty.").max(100),
  acceptTerms: z.literal("on", "Bạn cần đồng ý Điều khoản sử dụng và Chính sách bảo mật để tạo tài khoản."),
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
      const [user] = await tx
        .insert(users)
        .values({ email, fullName, passwordHash, termsVersion: TERMS_VERSION, termsAcceptedAt: new Date() })
        .returning({ id: users.id });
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

/** An existing account accepts the current Terms and Privacy Policy (see requireSession). */
export async function acceptTerms(_prev: FormState, formData: FormData): Promise<FormState> {
  const session = await getSession();
  if (!session) redirect("/login");
  if (formData.get("acceptTerms") !== "on") {
    return { fieldErrors: { acceptTerms: "Đánh dấu ô đồng ý để tiếp tục dùng Stayly." } };
  }
  await adminDb.update(users).set({ termsVersion: TERMS_VERSION, termsAcceptedAt: new Date() }).where(eq(users.id, session.user.id));
  // Navigate from the browser: a redirect() here would render the next page with this
  // request's cached session, which still has the old terms version.
  return { message: "Cảm ơn bạn. Đang mở Stayly…", redirectTo: session.activeTenantId ? "/app" : "/workspaces" };
}
