"use client";

import { useActionState } from "react";
import type { FormState } from "@/app/actions/form-state";
import { CheckboxField, Field, FormError, SubmitButton, TextareaField } from "@/components/form";
import { useModalClose } from "@/components/modal";
import { useActionToast } from "@/components/toast";

type Defaults = {
  name?: string;
  address?: string | null;
  billingDay?: number;
  paymentDueDays?: number;
  notes?: string | null;
};

export function PropertyForm({
  action,
  defaults,
  isNew,
}: {
  action: (prev: FormState, formData: FormData) => Promise<FormState>;
  defaults?: Defaults;
  isNew?: boolean;
}) {
  const [state, formAction, pending] = useActionState(action, null);
  const closeModal = useModalClose();
  useActionToast(state, closeModal ?? undefined);
  const v = state?.values;
  const e = state?.fieldErrors;
  const value = (k: keyof Defaults) => v?.[k] ?? (defaults?.[k] == null ? "" : String(defaults[k]));

  return (
    <form action={formAction} className="flex max-w-xl flex-col gap-4" noValidate>
      {closeModal ? <input type="hidden" name="_modal" value="1" /> : null}
      <FormError message={state?.error} />
      <Field label="Tên nhà" name="name" required placeholder="Dãy trọ Hoa Sứ" defaultValue={value("name")} error={e?.name} />
      <Field
        label="Địa chỉ"
        name="address"
        autoComplete="street-address"
        placeholder="12 Đường số 5, TP. Thủ Đức"
        defaultValue={value("address")}
        error={e?.address}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="Ngày chốt số hàng tháng"
          name="billingDay"
          inputMode="numeric"
          defaultValue={value("billingDay") || "1"}
          hint="Ngày ghi điện nước và lập hóa đơn (1–28)."
          error={e?.billingDay}
        />
        <Field
          label="Hạn thanh toán (ngày)"
          name="paymentDueDays"
          inputMode="numeric"
          defaultValue={value("paymentDueDays") || "5"}
          hint="Số ngày sau khi lập hóa đơn."
          error={e?.paymentDueDays}
        />
      </div>
      <TextareaField label="Ghi chú" name="notes" rows={3} defaultValue={value("notes")} error={e?.notes} />
      {isNew ? (
        <CheckboxField
          label="Tạo sẵn bảng giá dịch vụ phổ biến"
          name="withDefaultServices"
          defaultChecked
          hint="Điện 3.500đ/kWh, nước 100.000đ/người, internet 100.000đ/phòng, gửi xe. Sửa giá được sau."
        />
      ) : null}
      <div>
        <SubmitButton pending={pending} pendingText="Đang lưu…">
          {isNew ? "Thêm nhà" : "Lưu thay đổi"}
        </SubmitButton>
      </div>
    </form>
  );
}
