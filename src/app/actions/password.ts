"use server";

import { headers } from "next/headers";
import { z } from "zod";
import { passwordProblem } from "@/lib/auth/password";
import { requestPasswordReset, resetPassword, TOKEN_MINUTES } from "@/lib/auth/password-reset";
import { clientIp } from "@/lib/auth/session";
import type { FormState } from "./form-state";
import { reportError } from "@/lib/observability/report";

/** Every request takes at least this long, so timing does not reveal whether an email has an account. */
const MIN_RESPONSE_MS = 1500;

export async function forgotPassword(_prev: FormState, formData: FormData): Promise<FormState> {
  const raw = String(formData.get("email") ?? "").trim().toLowerCase();
  const email = z.email().safeParse(raw);
  if (!email.success) return { fieldErrors: { email: "Nhập email đã dùng để đăng ký." }, values: { email: raw } };

  const started = Date.now();
  try {
    await requestPasswordReset(email.data, clientIp(await headers()));
  } catch (err) {
    reportError("password-reset", err);
  }
  const wait = MIN_RESPONSE_MS - (Date.now() - started);
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));

  return {
    message: `Nếu ${email.data} có tài khoản Stayly, chúng tôi vừa gửi link đặt lại mật khẩu (dùng được trong ${TOKEN_MINUTES} phút). Xem cả thư mục Spam/Quảng cáo.`,
  };
}

export async function setNewPassword(token: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm") ?? "");
  const problem = passwordProblem(password);
  if (problem) return { fieldErrors: { password: problem } };
  if (password !== confirm) return { fieldErrors: { confirm: "Hai mật khẩu chưa giống nhau." } };

  const ok = await resetPassword(token, password);
  if (!ok) return { error: "Link này đã hết hạn hoặc đã được dùng. Hãy xin link mới." };
  return { message: "Đã đổi mật khẩu. Mọi thiết bị đã được đăng xuất; hãy đăng nhập lại bằng mật khẩu mới." };
}
