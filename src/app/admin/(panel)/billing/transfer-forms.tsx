"use client";

import { useActionState } from "react";
import { applyTransfer, ignoreTransfer } from "@/app/actions/admin-billing";
import { Field, FormError, SubmitButton } from "@/components/form";
import { useActionToast } from "@/components/toast";

export function ApplyTransferForm({
  paymentId,
  suggested,
}: {
  paymentId: string;
  suggested?: string | null;
}) {
  const [state, action, pending] = useActionState(
    applyTransfer.bind(null, paymentId),
    null,
  );
  useActionToast(state);
  return (
    <form action={action} className="flex flex-col gap-2" noValidate>
      <FormError message={state?.error} />
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start">
        <Field
          label="Mã đơn"
          name="code"
          placeholder="STY…"
          autoComplete="off"
          defaultValue={state?.values?.code ?? suggested ?? ""}
          error={state?.fieldErrors?.code}
          className="min-w-0 flex-1"
        />
        <div className="sm:pt-6">
          <SubmitButton pending={pending} pendingText="Đang gán…">
            Gán và gia hạn
          </SubmitButton>
        </div>
      </div>
    </form>
  );
}

export function IgnoreTransferForm({ paymentId }: { paymentId: string }) {
  const [state, action, pending] = useActionState(
    ignoreTransfer.bind(null, paymentId),
    null,
  );
  useActionToast(state);
  return (
    <form action={action} className="flex flex-col gap-2" noValidate>
      <FormError message={state?.error} />
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start">
        <Field
          label="Lý do bỏ qua"
          name="note"
          placeholder="Ví dụ: chuyển nhầm, đã hoàn tiền"
          defaultValue={state?.values?.note ?? ""}
          error={state?.fieldErrors?.note}
          className="min-w-0 flex-1"
        />
        <div className="sm:pt-6">
          <SubmitButton
            pending={pending}
            pendingText="Đang lưu…"
            variant="secondary"
          >
            Bỏ qua
          </SubmitButton>
        </div>
      </div>
    </form>
  );
}
