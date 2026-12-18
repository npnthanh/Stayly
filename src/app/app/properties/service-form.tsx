"use client";

import { useActionState, useState } from "react";
import type { FormState } from "@/app/actions/form-state";
import { CheckboxField, Field, FormError, FormSuccess, SelectField, SubmitButton, TextareaField } from "@/components/form";
import { useModalClose } from "@/components/modal";
import { useActionToast } from "@/components/toast";
import { formatNumber, formatTiers, type PriceTier } from "@/lib/money";
import { CALC_METHOD, SERVICE_KIND, type CalcMethod } from "@/lib/properties/labels";

type Defaults = {
  name: string;
  kind: keyof typeof SERVICE_KIND;
  calcMethod: CalcMethod;
  unitName: string;
  unitPrice: number;
  tiers: PriceTier[] | null;
  isDefault: boolean;
  isActive: boolean;
};

/** Example electricity tiers in the EVN style, offered when switching to tiered pricing. */
const EXAMPLE_TIERS = "50 1.984\n100 2.050\n200 2.380\n300 2.998\n400 3.350\n- 3.460";

export function ServiceForm({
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
  // The select is uncontrolled: React resets the form after every action, which puts it
  // back to its defaultValue. This state only decides which price fields to show, and
  // is re-synced on reset so the two never disagree.
  const initialMethod = (v?.calcMethod as CalcMethod) ?? defaults?.calcMethod ?? "per_room";
  const [method, setMethod] = useState<CalcMethod>(initialMethod);
  const tiered = method === "metered_tiered";

  return (
    <form action={formAction} onReset={() => setMethod(initialMethod)} className="flex flex-col gap-4" noValidate>
      {closeModal ? <input type="hidden" name="_modal" value="1" /> : null}
      <FormError message={state?.error} />
      <FormSuccess message={state?.message} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Tên dịch vụ" name="name" required placeholder="Rác" defaultValue={v?.name ?? defaults?.name} error={e?.name} />
        <SelectField label="Loại" name="kind" defaultValue={v?.kind ?? defaults?.kind ?? "other"} error={e?.kind}>
          {Object.entries(SERVICE_KIND).map(([k, label]) => (
            <option key={k} value={k}>
              {label}
            </option>
          ))}
        </SelectField>
      </div>
      <SelectField
        label="Cách tính"
        name="calcMethod"
        defaultValue={initialMethod}
        onChange={(ev) => setMethod(ev.target.value as CalcMethod)}
        hint={CALC_METHOD[method].hint}
        error={e?.calcMethod}
      >
        {Object.entries(CALC_METHOD).map(([k, m]) => (
          <option key={k} value={k}>
            {m.label}
          </option>
        ))}
      </SelectField>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="Đơn vị"
          name="unitName"
          required
          placeholder="kWh, m³, người, phòng, xe"
          defaultValue={v?.unitName ?? defaults?.unitName}
          error={e?.unitName}
        />
        {tiered ? null : (
          <Field
            label="Đơn giá"
            name="unitPrice"
            required
            inputMode="numeric"
            placeholder="100.000 hoặc 100k"
            defaultValue={v?.unitPrice ?? (defaults ? formatNumber(defaults.unitPrice) : undefined)}
            error={e?.unitPrice}
          />
        )}
      </div>
      {tiered ? (
        <TextareaField
          label="Bậc giá"
          name="tiers"
          rows={6}
          className="font-mono"
          defaultValue={v?.tiers ?? (defaults?.tiers?.length ? formatTiers(defaults.tiers) : EXAMPLE_TIERS)}
          hint={'Mỗi dòng: "<đến số> <giá>". Dòng cuối "- <giá>" là phần vượt bậc cuối.'}
          error={e?.tiers}
        />
      ) : null}
      <CheckboxField
        label="Tự thêm vào hợp đồng mới"
        name="isDefault"
        defaultChecked={v ? v.isDefault === "on" : (defaults?.isDefault ?? true)}
      />
      {isNew ? null : (
        <CheckboxField
          label="Đang áp dụng"
          name="isActive"
          defaultChecked={v ? v.isActive === "on" : (defaults?.isActive ?? true)}
          hint="Bỏ chọn để ngừng tính dịch vụ này trên hóa đơn mới. Hóa đơn cũ không đổi."
        />
      )}
      <div>
        <SubmitButton pending={pending} pendingText="Đang lưu…">
          {isNew ? "Thêm dịch vụ" : "Lưu thay đổi"}
        </SubmitButton>
      </div>
    </form>
  );
}
