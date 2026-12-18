"use client";

import { useActionState } from "react";
import { addMember, endContract } from "@/app/actions/contracts";
import { Field, FormError, FormSuccess, SubmitButton, TextareaField } from "@/components/form";
import { useModalClose } from "@/components/modal";
import { useActionToast } from "@/components/toast";
import { RenterPicker } from "../renter-fields";

export function EndContractForm({ contractId, today }: { contractId: string; today: string }) {
  const [state, action, pending] = useActionState(endContract.bind(null, contractId), null);
  const closeModal = useModalClose();
  useActionToast(state, closeModal ?? undefined);
  if (state?.message) return <FormSuccess message={state.message} />;
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <FormError message={state?.error} />
      <Field
        label="Ngày trả phòng"
        name="moveOutDate"
        type="date"
        defaultValue={state?.values?.moveOutDate ?? today}
        error={state?.fieldErrors?.moveOutDate}
        className="sm:max-w-xs"
      />
      <TextareaField
        label="Lý do / ghi chú"
        name="reason"
        rows={2}
        placeholder="Hết hạn, chuyển đi, hoàn cọc…"
        defaultValue={state?.values?.reason}
        error={state?.fieldErrors?.reason}
      />
      <p className="text-sm text-zinc-500">
        Phòng sẽ chuyển về “Trống”. Việc tính tiền tháng cuối và hoàn cọc sẽ làm ở phần hóa đơn.
      </p>
      <div>
        <SubmitButton pending={pending} pendingText="Đang xử lý…" variant="danger">
          Kết thúc hợp đồng
        </SubmitButton>
      </div>
    </form>
  );
}

export function AddMemberForm({
  contractId,
  options,
  canStoreIdNumber,
}: {
  contractId: string;
  options: { id: string; fullName: string; phone: string | null }[];
  canStoreIdNumber: boolean;
}) {
  const [state, action, pending] = useActionState(addMember.bind(null, contractId), null);
  const closeModal = useModalClose();
  useActionToast(state, closeModal ?? undefined);
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <FormError message={state?.error} />
      <FormSuccess message={state?.message} />
      <RenterPicker values={state?.values} errors={state?.fieldErrors} options={options} canStoreIdNumber={canStoreIdNumber} />
      <div>
        <SubmitButton pending={pending} pendingText="Đang thêm…">
          Thêm người ở cùng
        </SubmitButton>
      </div>
    </form>
  );
}
