"use client";

import { useActionState } from "react";
import { addInvoiceLine, recordPayment, voidInvoice } from "@/app/actions/billing";
import { Field, FormError, FormSuccess, SelectField, SubmitButton, TextareaField } from "@/components/form";
import { useModalClose } from "@/components/modal";
import { useActionToast } from "@/components/toast";
import { formatNumber } from "@/lib/money";

export function AddLineForm({ invoiceId }: { invoiceId: string }) {
  const [state, action, pending] = useActionState(addInvoiceLine.bind(null, invoiceId), null);
  const closeModal = useModalClose();
  useActionToast(state, closeModal ?? undefined);
  const v = state?.values;
  const e = state?.fieldErrors;
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <FormError message={state?.error} />
      <FormSuccess message={state?.message} />
      <div className="grid gap-4 sm:grid-cols-[10rem_1fr_10rem]">
        <SelectField label="Loại" name="direction" defaultValue={v?.direction ?? "discount"} error={e?.direction}>
          <option value="discount">Giảm trừ</option>
          <option value="charge">Thu thêm</option>
        </SelectField>
        <Field
          label="Nội dung"
          name="description"
          placeholder="Giảm tiền phòng do sửa chữa, phí vệ sinh…"
          autoComplete="off"
          defaultValue={v?.description}
          error={e?.description}
        />
        <Field label="Số tiền" name="amount" inputMode="numeric" placeholder="200k" autoComplete="off" defaultValue={v?.amount} error={e?.amount} />
      </div>
      <div>
        <SubmitButton pending={pending} pendingText="Đang thêm…">
          Thêm khoản
        </SubmitButton>
      </div>
    </form>
  );
}

export function PaymentForm({ invoiceId, owed, today }: { invoiceId: string; owed: number; today: string }) {
  const [state, action, pending] = useActionState(recordPayment.bind(null, invoiceId), null);
  const closeModal = useModalClose();
  useActionToast(state, closeModal ?? undefined);
  const v = state?.values;
  const e = state?.fieldErrors;
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <FormError message={state?.error} />
      <FormSuccess message={state?.message} />
      <div className="grid gap-4 sm:grid-cols-3">
        <Field
          label="Số tiền"
          name="amount"
          inputMode="numeric"
          autoComplete="off"
          // After a successful payment the form resets to what is still owed.
          defaultValue={v?.amount ?? formatNumber(owed)}
          key={owed}
          error={e?.amount}
        />
        <SelectField label="Hình thức" name="method" defaultValue={v?.method ?? "bank_transfer"} error={e?.method}>
          <option value="bank_transfer">Chuyển khoản</option>
          <option value="cash">Tiền mặt</option>
          <option value="other">Khác</option>
        </SelectField>
        <Field label="Ngày thu" name="paidOn" type="date" max={today} defaultValue={v?.paidOn ?? today} error={e?.paidOn} />
      </div>
      <Field label="Ghi chú" name="note" autoComplete="off" placeholder="Không bắt buộc" defaultValue={v?.note} error={e?.note} />
      <div>
        <SubmitButton pending={pending} pendingText="Đang ghi…">
          Ghi nhận đã thu
        </SubmitButton>
      </div>
    </form>
  );
}

export function VoidForm({ invoiceId }: { invoiceId: string }) {
  const [state, action, pending] = useActionState(voidInvoice.bind(null, invoiceId), null);
  const closeModal = useModalClose();
  useActionToast(state, closeModal ?? undefined);
  if (state?.message) return <FormSuccess message={state.message} />;
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <FormError message={state?.error} />
      <TextareaField
        label="Lý do hủy"
        name="reason"
        rows={2}
        placeholder="Tính sai chỉ số, tạo nhầm…"
        defaultValue={state?.values?.reason}
        error={state?.fieldErrors?.reason}
      />
      <div>
        <SubmitButton pending={pending} pendingText="Đang hủy…" variant="danger">
          Hủy hóa đơn
        </SubmitButton>
      </div>
    </form>
  );
}

export function PrintButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="inline-flex h-10 items-center justify-center rounded-xl border border-[#D8CEF2] bg-white px-4 text-sm font-medium text-[#2B244D] transition-all duration-150 hover:-translate-y-px hover:border-[#8DB9FD] hover:bg-[#EEF5FF] hover:shadow-[0_4px_12px_-6px_rgba(59,116,232,0.35)] active:translate-y-0 active:scale-[0.98]"
    >
      In hóa đơn
    </button>
  );
}
