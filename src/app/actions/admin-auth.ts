"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { isPlatformAdmin } from "@/lib/admin/auth";
import { safeAdminPath } from "@/lib/admin/paths";
import { checkCredentials } from "@/lib/auth/credentials";
import { createSession, destroySession } from "@/lib/auth/session";
import { zodFieldErrors as fieldErrors } from "@/lib/forms";
import type { FormState } from "./form-state";

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().min(1, "Nhập email."),
  password: z.string().min(1, "Nhập mật khẩu."),
});

/**
 * Login for the admin area only. Accounts without admin rights get the same
 * message as a wrong password, so the page does not tell who is an admin.
 */
export async function adminLogin(_prev: FormState, formData: FormData): Promise<FormState> {
  const raw = Object.fromEntries(formData) as Record<string, string>;
  const values = { email: raw.email ?? "" };
  const parsed = loginSchema.safeParse(raw);
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error), values };

  const checked = await checkCredentials(parsed.data.email, parsed.data.password);
  if ("error" in checked) return { error: checked.error, values };
  if (!(await isPlatformAdmin(checked.userId))) return { error: "Email hoặc mật khẩu không đúng.", values };

  await createSession(checked.userId, null, "admin");
  redirect(safeAdminPath(raw.next));
}

export async function adminLogout(): Promise<void> {
  await destroySession("admin");
  redirect("/admin/login");
}
