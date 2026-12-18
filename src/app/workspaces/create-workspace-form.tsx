"use client";

import { useActionState } from "react";
import { createWorkspace } from "@/app/actions/workspace";
import { Field, FormError, SubmitButton } from "@/components/form";
import { useActionToast } from "@/components/toast";

export function CreateWorkspaceForm() {
  const [state, action, pending] = useActionState(createWorkspace, null);
  useActionToast(state);
  return (
    <form action={action} className="mt-3 flex flex-col gap-3" noValidate>
      <FormError message={state?.error} />
      <Field
        label="Tên nhà trọ hoặc công ty"
        name="name"
        placeholder="Nhà trọ Hoa Sứ"
        required
        defaultValue={state?.values?.name}
        error={state?.fieldErrors?.name}
      />
      <SubmitButton pending={pending} pendingText="Đang tạo…">
        Tạo và chuyển sang
      </SubmitButton>
    </form>
  );
}
