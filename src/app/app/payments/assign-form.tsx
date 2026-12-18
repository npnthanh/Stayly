"use client";

import { useActionState } from "react";
import { assignPayment } from "@/app/actions/payments";
import { FormError, FormSuccess, SubmitButton } from "@/components/form";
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
  if (!options.length) return <p className="text-sm text-zinc-500">Không còn hóa đơn nào chưa thu để gán.</p>;
  return (
    <form action={action} className="flex flex-col gap-2">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <label className="sr-only" htmlFor={`inv-${paymentId}`}>
          Gán vào hóa đơn
        </label>
        <select
          id={`inv-${paymentId}`}
          name="invoiceId"
          defaultValue={suggested ?? ""}
          className="h-10 min-w-0 flex-1 rounded-lg border border-zinc-300 bg-white px-3 text-sm text-zinc-900"
          aria-invalid={state?.fieldErrors?.invoiceId ? true : undefined}
        >
          <option value="">— Chọn hóa đơn —</option>
          {options.map((o) => (
            <option key={o.id} value={o.id}>
              {o.propertyName} · {o.roomCode} · {periodLabel(o.period)}
              {o.renterName ? ` · ${o.renterName}` : ""} · còn {formatVnd(o.owed)}
            </option>
          ))}
        </select>
        <SubmitButton pending={pending} pendingText="Đang gạch…">
          Gạch nợ
        </SubmitButton>
      </div>
      <FormError message={state?.error ?? state?.fieldErrors?.invoiceId} />
      <FormSuccess message={state?.message} />
    </form>
  );
}
