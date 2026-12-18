"use client";

import { useActionState } from "react";
import { saveBankAccount, saveInvoiceSettings } from "@/app/actions/settings";
import { Field, FormError, FormSuccess, SelectField, SubmitButton } from "@/components/form";
import { BANKS } from "@/lib/payments/banks";

export function BankAccountForm({
  current,
}: {
  current: { bankBin: string; accountNumber: string; accountName: string } | null;
}) {
  const [state, action, pending] = useActionState(saveBankAccount, null);
  const v = state?.values;
  const e = state?.fieldErrors;
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <FormError message={state?.error} />
      <FormSuccess message={state?.message} />
      <SelectField label="Ngân hàng" name="bankBin" defaultValue={v?.bankBin ?? current?.bankBin ?? ""} error={e?.bankBin}>
        <option value="">— Chọn ngân hàng —</option>
        {BANKS.map((b) => (
          <option key={b.bin} value={b.bin}>
            {b.name}
          </option>
        ))}
      </SelectField>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="Số tài khoản"
          name="accountNumber"
          inputMode="numeric"
          autoComplete="off"
          defaultValue={v?.accountNumber ?? current?.accountNumber ?? ""}
          error={e?.accountNumber}
        />
        <Field
          label="Chủ tài khoản"
          name="accountName"
          autoComplete="off"
          placeholder="NGUYEN VAN A"
          hint="Viết như trên thẻ; tự đổi sang chữ in không dấu."
          defaultValue={v?.accountName ?? current?.accountName ?? ""}
          error={e?.accountName}
        />
      </div>
      <div>
        <SubmitButton pending={pending} pendingText="Đang lưu…">
          Lưu tài khoản
        </SubmitButton>
      </div>
    </form>
  );
}

export function InvoiceSettingsForm({ roundingStep, autoInvoice }: { roundingStep: number; autoInvoice: string }) {
  const [state, action, pending] = useActionState(saveInvoiceSettings, null);
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <FormError message={state?.error} />
      <FormSuccess message={state?.message} />
      <SelectField
        label="Làm tròn tổng hóa đơn"
        name="roundingStep"
        defaultValue={state?.values?.roundingStep ?? String(roundingStep)}
        error={state?.fieldErrors?.roundingStep}
        className="sm:max-w-xs"
      >
        <option value="1">Không làm tròn</option>
        <option value="500">Tới 500 đ</option>
        <option value="1000">Tới 1.000 đ</option>
      </SelectField>
      <SelectField
        label="Tự tạo hóa đơn hằng tháng"
        name="autoInvoice"
        defaultValue={state?.values?.autoInvoice ?? autoInvoice}
        error={state?.fieldErrors?.autoInvoice}
        hint="Chạy mỗi sáng khoảng 8 giờ. Mỗi nhà bắt đầu từ ngày chốt số của nhà đó; phòng chưa chốt số điện nước sẽ được tạo vào sáng hôm sau khi đã chốt."
        className="sm:max-w-md"
      >
        <option value="off">Tắt, tôi tự bấm tạo</option>
        <option value="draft">Tạo hóa đơn nháp để tôi xem rồi phát hành</option>
        <option value="issue">Tạo và phát hành luôn</option>
      </SelectField>
      <div>
        <SubmitButton pending={pending} pendingText="Đang lưu…">
          Lưu
        </SubmitButton>
      </div>
    </form>
  );
}
