"use client";

import { useSearchParams } from "next/navigation";
import { useActionState } from "react";
import type { FormState } from "@/app/actions/form-state";
import { Field, FormError, SubmitButton } from "@/components/form";

/** Email + password form; each area passes its own login action. Reads ?next= from the URL. */
export function LoginForm({ login }: { login: (prev: FormState, formData: FormData) => Promise<FormState> }) {
  const [state, action, pending] = useActionState(login, null);
  const next = useSearchParams().get("next") ?? "";

  return (
    <form action={action} className="mt-4 flex flex-col gap-3.5" noValidate>
      <FormError message={state?.error} />
      <input type="hidden" name="next" value={next} />
      <Field
        label="Email"
        name="email"
        type="email"
        autoComplete="email"
        required
        defaultValue={state?.values?.email}
        error={state?.fieldErrors?.email}
      />
      <Field
        label="Mật khẩu"
        name="password"
        type="password"
        autoComplete="current-password"
        required
        error={state?.fieldErrors?.password}
      />
      <SubmitButton pending={pending} pendingText="Đang đăng nhập…">
        Đăng nhập
      </SubmitButton>
    </form>
  );
}
