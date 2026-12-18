"use client";

import { useActionState } from "react";
import { assignPayment } from "@/app/actions/payments";
import { CustomSelect } from "@/components/custom-select";
import { FormError, FormSuccess, SubmitButton } from "@/components/form";
import { useActionToast } from "@/components/toast";
import { formatVnd } from "@/lib/money";
import { periodLabel } from "@/lib/billing/period";

export type InvoiceOption = {
  id: string;
  code: string;
  period: string;
  roomCode: string;
  propertyName: string;
  renterName: string | null;
  owed: number;
};

export function AssignForm({ paymentId, options, suggested }: { paymentId: string; options: InvoiceOption[]; suggested?: string }) {
  const [state, action, pending] = useActionState(assignPayment.bind(null, paymentId), null);
  useActionToast(state);
  if (!options.length) return <p className="text-sm text-[#6C668A]">Không còn hóa đơn nào chưa thu để gán.</p>;
  return (
    <form action={action} className="flex flex-col gap-2">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <label className="sr-only" htmlFor={`inv-${paymentId}`}>
          Gán vào hóa đơn
        </label>
        <div className="min-w-0 flex-1">
          <CustomSelect
            id={`inv-${paymentId}`}
            name="invoiceId"
            defaultValue={suggested ?? ""}
            aria-label="Gán vào hóa đơn"
            aria-invalid={state?.fieldErrors?.invoiceId ? true : undefined}
            className="!h-10"
            options={[
              { value: "", label: "— Chọn hóa đơn —" },
              ...options.map((o) => ({
                value: o.id,
                label: `${o.propertyName} · ${o.roomCode} · ${periodLabel(o.period)}${o.renterName ? ` · ${o.renterName}` : ""} · còn ${formatVnd(o.owed)}`,
              })),
            ]}
          />
        </div>
        <SubmitButton pending={pending} pendingText="Đang gạch…">
          Gạch nợ
        </SubmitButton>
      </div>
      <FormError message={state?.error ?? state?.fieldErrors?.invoiceId} />
      <FormSuccess message={state?.message} />
    </form>
  );
}
