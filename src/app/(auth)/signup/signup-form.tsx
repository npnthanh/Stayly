"use client";

import { useActionState } from "react";
import { signup } from "@/app/actions/auth";
import { Field, FormError, SubmitButton } from "@/components/form";

export function SignupForm() {
  const [state, action, pending] = useActionState(signup, null);
  const v = state?.values;
  const e = state?.fieldErrors;

  return (
    <form action={action} className="mt-6 flex flex-col gap-4" noValidate>
      <FormError message={state?.error} />
      <Field label="Họ tên" name="fullName" autoComplete="name" required defaultValue={v?.fullName} error={e?.fullName} />
      <Field
        label="Email"
        name="email"
        type="email"
        autoComplete="email"
        required
        defaultValue={v?.email}
        error={e?.email}
      />
      <Field
        label="Mật khẩu"
        name="password"
        type="password"
        autoComplete="new-password"
        required
        minLength={8}
        hint="Ít nhất 8 ký tự."
        error={e?.password}
      />
      <Field
        label="Tên nhà trọ"
        name="workspaceName"
        placeholder="Nhà trọ Hoa Sứ"
        required
        defaultValue={v?.workspaceName}
        hint="Có thể đổi sau. Nếu bạn có nhiều nhà, các nhà đều nằm trong cùng một tài khoản này."
        error={e?.workspaceName}
      />
      <SubmitButton pending={pending} pendingText="Đang tạo tài khoản…">
        Tạo tài khoản
      </SubmitButton>
    </form>
  );
}
