"use client";

import { useActionState } from "react";
import { signup } from "@/app/actions/auth";
import Link from "next/link";
import { CheckboxField, Field, FormError, SubmitButton } from "@/components/form";

export function SignupForm() {
  const [state, action, pending] = useActionState(signup, null);
  const v = state?.values;
  const e = state?.fieldErrors;

  return (
    <form action={action} className="mt-4 flex flex-col gap-3" noValidate>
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
        placeholder="Ít nhất 8 ký tự"
        error={e?.password}
      />
      <Field
        label="Tên nhà trọ"
        name="workspaceName"
        placeholder="Nhà trọ Hoa Sứ"
        required
        defaultValue={v?.workspaceName}
        hint="Có thể đổi sau. Nhiều nhà vẫn quản lý trong cùng tài khoản."
        error={e?.workspaceName}
      />
      <TermsCheckbox error={e?.acceptTerms} />
      <SubmitButton pending={pending} pendingText="Đang tạo tài khoản…" className="mt-1">
        Tạo tài khoản
      </SubmitButton>
    </form>
  );
}

/** Not pre-ticked: the law requires an explicit, active choice. */
export function TermsCheckbox({ error }: { error?: string }) {
  return (
    <div className="flex flex-col gap-1">
      <CheckboxField
        name="acceptTerms"
        label="Tôi đồng ý với Điều khoản sử dụng và Chính sách bảo mật"
        aria-invalid={error ? true : undefined}
        hint={
          <>
            Đọc{" "}
            <Link href="/terms" target="_blank" className="font-medium text-[#3B74E8] hover:underline">
              Điều khoản sử dụng
            </Link>{" "}
            và{" "}
            <Link href="/privacy" target="_blank" className="font-medium text-[#3B74E8] hover:underline">
              Chính sách bảo mật
            </Link>
            . Bạn là bên chịu trách nhiệm về dữ liệu người thuê mình nhập vào Stayly.
          </>
        }
      />
      {error ? (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      ) : null}
    </div>
  );
}
