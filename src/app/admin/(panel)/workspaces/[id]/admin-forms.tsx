"use client";

import { useActionState } from "react";
import { changePlan, changeStatus, extendTrial } from "@/app/actions/admin";
import { Field, FormError, FormSuccess, SelectField, SubmitButton, TextareaField } from "@/components/form";
import { useActionToast } from "@/components/toast";
import { formatVnd } from "@/lib/money";
import { TENANT_STATUS, TENANT_STATUSES, type TenantStatus } from "@/lib/workspace-status";

type PlanOption = { id: string; name: string; maxRooms: number | null; priceMonthly: number; isActive: boolean };

export function PlanForm({ tenantId, current, plans }: { tenantId: string; current: string | null; plans: PlanOption[] }) {
  const [state, action, pending] = useActionState(changePlan.bind(null, tenantId), null);
  useActionToast(state);
  return (
    <form action={action} className="flex flex-col gap-3" noValidate>
      <FormError message={state?.error} />
      <FormSuccess message={state?.message} />
      <SelectField label="Gói" name="planId" defaultValue={current ?? ""} error={state?.fieldErrors?.planId}>
        {current === null ? <option value="">— Chưa có gói —</option> : null}
        {plans
          .filter((p) => p.isActive || p.id === current)
          .map((p) => (
            <option key={p.id} value={p.id}>
              {p.name} · {p.maxRooms === null ? "không giới hạn phòng" : `tối đa ${p.maxRooms} phòng`} ·{" "}
              {p.priceMonthly ? `${formatVnd(p.priceMonthly)}/tháng` : "miễn phí"}
            </option>
          ))}
      </SelectField>
      <div>
        <SubmitButton pending={pending} pendingText="Đang lưu…">
          Đổi gói
        </SubmitButton>
      </div>
    </form>
  );
}

export function StatusForm({ tenantId, current }: { tenantId: string; current: TenantStatus }) {
  const [state, action, pending] = useActionState(changeStatus.bind(null, tenantId), null);
  useActionToast(state);
  const v = state?.values;
  return (
    <form action={action} className="flex flex-col gap-3" noValidate>
      <FormError message={state?.error} />
      <FormSuccess message={state?.message} />
      <SelectField
        label="Trạng thái"
        name="status"
        defaultValue={v?.status ?? current}
        error={state?.fieldErrors?.status}
        hint="Tạm khóa và Đã hủy chặn mọi thành viên mở workspace."
      >
        {TENANT_STATUSES.map((s) => (
          <option key={s} value={s}>
            {TENANT_STATUS[s].label}
          </option>
        ))}
      </SelectField>
      <TextareaField
        label="Lý do"
        name="reason"
        rows={2}
        defaultValue={v?.reason ?? ""}
        error={state?.fieldErrors?.reason}
        hint="Bắt buộc khi khóa hoặc hủy. Chỉ quản trị viên thấy."
      />
      <div>
        <SubmitButton pending={pending} pendingText="Đang lưu…">
          Đổi trạng thái
        </SubmitButton>
      </div>
    </form>
  );
}

export function TrialForm({ tenantId }: { tenantId: string }) {
  const [state, action, pending] = useActionState(extendTrial.bind(null, tenantId), null);
  useActionToast(state);
  return (
    <form action={action} className="flex flex-col gap-3" noValidate>
      <FormError message={state?.error} />
      <FormSuccess message={state?.message} />
      <Field
        label="Gia hạn thêm (ngày)"
        name="days"
        inputMode="numeric"
        defaultValue={state?.values?.days ?? "14"}
        error={state?.fieldErrors?.days}
        className="max-w-40"
      />
      <div>
        <SubmitButton pending={pending} pendingText="Đang lưu…">
          Gia hạn
        </SubmitButton>
      </div>
    </form>
  );
}
