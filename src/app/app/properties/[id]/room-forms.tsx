"use client";

import { useActionState, useState } from "react";
import { bulkCreateRooms, createRoom } from "@/app/actions/properties";
import { Field, FormError, FormSuccess, SubmitButton } from "@/components/form";
import { useModalClose } from "@/components/modal";
import { useActionToast } from "@/components/toast";

/** Add one room, or generate many at once (P101–P305...). */
export function AddRooms({ propertyId }: { propertyId: string }) {
  const [mode, setMode] = useState<"one" | "bulk">("one");
  return (
    <div>
      <div role="tablist" aria-label="Cách thêm phòng" className="mb-4 inline-flex rounded-xl bg-[#EDE8F8] p-1 text-sm">
        {(
          [
            ["one", "Thêm một phòng"],
            ["bulk", "Thêm nhiều phòng"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={mode === key}
            onClick={() => setMode(key)}
            className={`rounded-lg px-3.5 py-1.5 font-medium transition-all duration-150 ${
              mode === key
                ? "bg-[#2B244D] text-white shadow-xs"
                : "text-[#4C466B] hover:bg-white/70 hover:text-[#1E1B3A]"
            }`}
          >
            {label}
          </button>
        ))}
      </div>
      {mode === "one" ? <AddRoomForm propertyId={propertyId} /> : <BulkRoomsForm propertyId={propertyId} />}
    </div>
  );
}

function AddRoomForm({ propertyId }: { propertyId: string }) {
  const [state, action, pending] = useActionState(createRoom.bind(null, propertyId), null);
  const closeModal = useModalClose();
  useActionToast(state, closeModal ?? undefined);
  const v = state?.values;
  const e = state?.fieldErrors;
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <FormError message={state?.error} />
      <FormSuccess message={state?.message} />
      <div className="grid gap-4 sm:grid-cols-4">
        <Field label="Mã phòng" name="code" required placeholder="P101" defaultValue={v?.code} error={e?.code} />
        <Field label="Tầng" name="floor" inputMode="numeric" placeholder="1" defaultValue={v?.floor} error={e?.floor} />
        <Field
          label="Diện tích (m²)"
          name="areaM2"
          inputMode="decimal"
          placeholder="20"
          defaultValue={v?.areaM2}
          error={e?.areaM2}
        />
        <Field
          label="Số người tối đa"
          name="maxOccupants"
          inputMode="numeric"
          placeholder="3"
          defaultValue={v?.maxOccupants}
          error={e?.maxOccupants}
        />
      </div>
      <Field
        label="Giá thuê mỗi tháng"
        name="baseRent"
        required
        inputMode="numeric"
        placeholder="3.000.000 hoặc 3tr"
        defaultValue={v?.baseRent}
        error={e?.baseRent}
        className="sm:max-w-xs"
      />
      <div>
        <SubmitButton pending={pending} pendingText="Đang thêm…">
          Thêm phòng
        </SubmitButton>
      </div>
    </form>
  );
}

function BulkRoomsForm({ propertyId }: { propertyId: string }) {
  const [state, action, pending] = useActionState(bulkCreateRooms.bind(null, propertyId), null);
  const closeModal = useModalClose();
  useActionToast(state, closeModal ?? undefined);
  const v = state?.values;
  const e = state?.fieldErrors;
  const initial = { prefix: v?.prefix ?? "P", from: v?.floorFrom ?? "1", to: v?.floorTo ?? "3", per: v?.perFloor ?? "5" };
  const [preview, setPreview] = useState(initial);
  const sample = previewCodes(preview);

  return (
    <form
      action={action}
      className="flex flex-col gap-4"
      noValidate
      // React resets the form after each submit; bring the preview back in line.
      onReset={() => setPreview(initial)}
      onChange={(ev) => {
        const f = new FormData(ev.currentTarget);
        setPreview({
          prefix: String(f.get("prefix") ?? ""),
          from: String(f.get("floorFrom") ?? ""),
          to: String(f.get("floorTo") ?? ""),
          per: String(f.get("perFloor") ?? ""),
        });
      }}
    >
      <FormError message={state?.error} />
      <FormSuccess message={state?.message} />
      <div className="grid gap-4 sm:grid-cols-4">
        <Field label="Tiền tố mã" name="prefix" defaultValue={initial.prefix} error={e?.prefix} />
        <Field label="Từ tầng" name="floorFrom" inputMode="numeric" defaultValue={initial.from} error={e?.floorFrom} />
        <Field label="Đến tầng" name="floorTo" inputMode="numeric" defaultValue={initial.to} error={e?.floorTo} />
        <Field label="Số phòng mỗi tầng" name="perFloor" inputMode="numeric" defaultValue={initial.per} error={e?.perFloor} />
      </div>
      <Field
        label="Giá thuê chung"
        name="baseRent"
        required
        inputMode="numeric"
        placeholder="3.000.000 hoặc 3tr"
        defaultValue={v?.baseRent}
        hint="Sửa giá từng phòng sau nếu khác nhau."
        error={e?.baseRent}
        className="sm:max-w-xs"
      />
      {sample ? (
        <p className="text-sm text-zinc-600">
          Sẽ tạo <span className="font-medium text-zinc-900">{sample.count} phòng</span>: {sample.text}. Mã đã có sẽ được
          bỏ qua.
        </p>
      ) : null}
      <div>
        <SubmitButton pending={pending} pendingText="Đang tạo…">
          Tạo các phòng
        </SubmitButton>
      </div>
    </form>
  );
}

function previewCodes(p: { prefix: string; from: string; to: string; per: string }) {
  const from = Number(p.from);
  const to = Number(p.to);
  const per = Number(p.per);
  if (![from, to, per].every(Number.isInteger) || to < from || per < 1 || per > 50) return null;
  const code = (f: number, i: number) => `${p.prefix.trim()}${f}${String(i).padStart(2, "0")}`;
  const floors = to - from + 1;
  const text =
    floors === 1
      ? `${code(from, 1)}–${code(from, per)}`
      : `${code(from, 1)}–${code(from, per)}, …, ${code(to, 1)}–${code(to, per)}`;
  return { count: floors * per, text };
}
