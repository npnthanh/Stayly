"use client";

import { useActionState } from "react";
import { deleteRoom, updateRoom } from "@/app/actions/properties";
import { CheckboxField, Field, FormError, SelectField, SubmitButton, TextareaField } from "@/components/form";
import { useModalClose } from "@/components/modal";
import { useActionToast } from "@/components/toast";
import { formatNumber } from "@/lib/money";
import { ROOM_STATUS, type RoomStatus } from "@/lib/properties/labels";

type Room = {
  id: string;
  code: string;
  floor: number | null;
  areaM2: number | null;
  baseRent: number;
  maxOccupants: number | null;
  status: RoomStatus;
  notes: string | null;
};

export function EditRoomForm({ room }: { room: Room }) {
  const [state, action, pending] = useActionState(updateRoom.bind(null, room.id), null);
  const closeModal = useModalClose();
  useActionToast(state, closeModal ?? undefined);
  const v = state?.values;
  const e = state?.fieldErrors;
  const str = (n: number | null) => (n == null ? "" : String(n));
  const occupied = room.status === "occupied";

  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      {closeModal ? <input type="hidden" name="_modal" value="1" /> : null}
      <FormError message={state?.error} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Mã phòng" name="code" required defaultValue={v?.code ?? room.code} error={e?.code} />
        <Field
          label="Giá thuê mỗi tháng"
          name="baseRent"
          required
          inputMode="numeric"
          defaultValue={v?.baseRent ?? formatNumber(room.baseRent)}
          hint="Hợp đồng đang chạy giữ giá đã ký; giá mới áp dụng cho hợp đồng sau."
          error={e?.baseRent}
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Tầng" name="floor" inputMode="numeric" defaultValue={v?.floor ?? str(room.floor)} error={e?.floor} />
        <Field
          label="Diện tích (m²)"
          name="areaM2"
          inputMode="decimal"
          defaultValue={v?.areaM2 ?? str(room.areaM2)}
          error={e?.areaM2}
        />
        <Field
          label="Số người tối đa"
          name="maxOccupants"
          inputMode="numeric"
          defaultValue={v?.maxOccupants ?? str(room.maxOccupants)}
          error={e?.maxOccupants}
        />
      </div>
      <SelectField
        label="Trạng thái"
        name="status"
        defaultValue={v?.status ?? room.status}
        disabled={occupied}
        hint={occupied ? "Phòng đang có hợp đồng. Trạng thái sẽ đổi khi kết thúc hợp đồng." : undefined}
        error={e?.status}
        className="sm:max-w-xs"
      >
        {(Object.keys(ROOM_STATUS) as RoomStatus[])
          .filter((s) => s !== "occupied" || occupied)
          .map((s) => (
            <option key={s} value={s}>
              {ROOM_STATUS[s].label}
            </option>
          ))}
      </SelectField>
      {/* A disabled select is not submitted; send the current value so validation passes. */}
      {occupied ? <input type="hidden" name="status" value="occupied" /> : null}
      <TextareaField label="Ghi chú" name="notes" rows={3} defaultValue={v?.notes ?? room.notes ?? ""} error={e?.notes} />
      <div>
        <SubmitButton pending={pending} pendingText="Đang lưu…">
          Lưu thay đổi
        </SubmitButton>
      </div>
    </form>
  );
}

export function DeleteRoomForm({ roomId, code }: { roomId: string; code: string }) {
  const [state, action, pending] = useActionState(deleteRoom.bind(null, roomId), null);
  const closeModal = useModalClose();
  useActionToast(state, closeModal ?? undefined);
  return (
    <form action={action} className="mt-3 flex flex-col gap-4">
      {closeModal ? <input type="hidden" name="_modal" value="1" /> : null}
      <FormError message={state?.error} />
      <CheckboxField label={`Tôi muốn xóa phòng ${code}`} name="confirm" hint="Không hoàn tác được." required />
      <div>
        <SubmitButton pending={pending} pendingText="Đang xóa…" variant="danger">
          Xóa phòng
        </SubmitButton>
      </div>
    </form>
  );
}
