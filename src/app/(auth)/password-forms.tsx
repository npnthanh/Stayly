"use client";

import Link from "next/link";
import { useActionState } from "react";
import { forgotPassword, setNewPassword } from "@/app/actions/password";
import { Field, FormError, FormSuccess, SubmitButton } from "@/components/form";

export function ForgotPasswordForm() {
  const [state, action, pending] = useActionState(forgotPassword, null);
  if (state?.message) {
    return (
      <div className="mt-4">
        <FormSuccess message={state.message} />
      </div>
    );
  }
  return (
    <form action={action} className="mt-4 flex flex-col gap-3.5" noValidate>
      <Field
        label="Email"
        name="email"
        type="email"
        autoComplete="email"
        required
        defaultValue={state?.values?.email}
        error={state?.fieldErrors?.email}
      />
      <SubmitButton pending={pending} pendingText="Đang gửi…">
        Gửi link đặt lại mật khẩu
      </SubmitButton>
    </form>
  );
}

export function NewPasswordForm({ token, email }: { token: string; email: string }) {
  const [state, action, pending] = useActionState(setNewPassword.bind(null, token), null);
  if (state?.message) {
    return (
      <div className="mt-4 flex flex-col gap-3">
        <FormSuccess message={state.message} />
        <Link href="/login" className="font-semibold text-[#1D4FA8] hover:underline">
          Đăng nhập →
        </Link>
      </div>
    );
  }
  return (
    <form action={action} className="mt-4 flex flex-col gap-3.5" noValidate>
      <FormError message={state?.error} />
      {/* Lets password managers save the new password under the right account. */}
      <input type="email" name="username" autoComplete="username" value={email} readOnly hidden />
      <Field
        label="Mật khẩu mới"
        name="password"
        type="password"
        autoComplete="new-password"
        required
        hint="Ít nhất 8 ký tự."
        error={state?.fieldErrors?.password}
      />
      <Field label="Nhập lại mật khẩu mới" name="confirm" type="password" autoComplete="new-password" required error={state?.fieldErrors?.confirm} />
      <SubmitButton pending={pending} pendingText="Đang lưu…">
        Đặt mật khẩu mới
      </SubmitButton>
      {state?.error ? (
        <Link href="/forgot-password" className="text-sm font-semibold text-[#1D4FA8] hover:underline">
          Xin link mới
        </Link>
      ) : null}
    </form>
  );
}
