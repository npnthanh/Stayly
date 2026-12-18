"use client";

import { useActionState } from "react";
import { acceptTerms } from "@/app/actions/auth";
import { SubmitButton } from "@/components/form";
import { useActionToast } from "@/components/toast";
import { TermsCheckbox } from "../signup/signup-form";

export function AcceptTermsForm() {
  const [state, action, pending] = useActionState(acceptTerms, null);
  useActionToast(state);
  return (
    <form action={action} className="mt-4 flex flex-col gap-3" noValidate>
      <TermsCheckbox error={state?.fieldErrors?.acceptTerms} />
      <SubmitButton pending={pending} pendingText="Đang lưu…">
        Đồng ý và tiếp tục
      </SubmitButton>
    </form>
  );
}
