"use client";

import { useActionState, useState } from "react";
import type { FormState } from "@/app/actions/form-state";
import { Field, FormError, SelectField, SubmitButton, TextareaField } from "@/components/form";
import { useModalClose } from "@/components/modal";
import { useActionToast } from "@/components/toast";
import { formatNumber, formatVnd } from "@/lib/money";
import { CALC_METHOD, type CalcMethod } from "@/lib/properties/labels";
import { addMonths } from "@/lib/renters/normalize";
import { RenterPicker } from "./renter-fields";

export type RoomOption = {
  id: string;
  code: string;
  status: string;
  baseRent: number;
  maxOccupants: number | null;
  propertyId: string;
  propertyName: string;
};

export type ServiceOption = {
  id: string;
  propertyId: string;
  name: string;
  calcMethod: CalcMethod;
  unitName: string;
  unitPrice: number;
  isDefault: boolean;
};

type Picked = { serviceId: string; quantity: number; unitPriceOverride: number | null };

type Props = {
  action: (prev: FormState, formData: FormData) => Promise<FormState>;
  services: ServiceOption[];
  today: string;
} & (
  | {
      mode: "create";
      rooms: RoomOption[];
      initialRoomId?: string;
      renterOptions: { id: string; fullName: string; phone: string | null }[];
      canStoreIdNumber: boolean;
    }
  | {
      mode: "edit";
      propertyId: string;
      defaults: {
        startDate: string;
        endDate: string | null;
        rentAmount: number;
        depositAmount: number;
        occupants: number;
        notes: string | null;
      };
      picked: Picked[];
    }
);

export function ContractForm(props: Props) {
  const [state, formAction, pending] = useActionState(props.action, null);
  const closeModal = useModalClose();
  useActionToast(state, closeModal ?? undefined);
  const v = state?.values;
  const e = state?.fieldErrors;

  const rooms = props.mode === "create" ? props.rooms : [];
  const [roomId, setRoomId] = useState(v?.roomId ?? (props.mode === "create" ? (props.initialRoomId ?? "") : ""));
  const room = rooms.find((r) => r.id === roomId);
  const propertyId = props.mode === "edit" ? props.propertyId : room?.propertyId;
  const services = props.services.filter((s) => s.propertyId === propertyId);

  const d = props.mode === "edit" ? props.defaults : null;
  const rentDefault = v?.rentAmount ?? (d ? formatNumber(d.rentAmount) : room ? formatNumber(room.baseRent) : "");
  const depositDefault = v?.depositAmount ?? (d ? formatNumber(d.depositAmount) : room ? formatNumber(room.baseRent) : "");
  const startDefault = v?.startDate ?? d?.startDate ?? props.today;
  const endDefault = v?.endDate ?? d?.endDate ?? "";

  const [startDate, setStartDate] = useState(startDefault);
  const [endDate, setEndDate] = useState(endDefault);
  const setTerm = (months: number) => {
    setEndDate(addMonths(startDate || props.today, months));
  };

  return (
    <form action={formAction} className="flex flex-col gap-8" noValidate>
      {closeModal ? <input type="hidden" name="_modal" value="1" /> : null}
      <FormError message={state?.error} />

      {props.mode === "create" ? (
        <section className="flex flex-col gap-4">
          <h2 className="font-semibold text-zinc-900">Phòng</h2>
          {rooms.length === 0 ? (
            <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
              Không còn phòng trống. Thêm phòng hoặc kết thúc hợp đồng cũ trước.
            </p>
          ) : (
            <SelectField
              label="Phòng"
              name="roomId"
              defaultValue={roomId}
              onChange={(ev) => setRoomId(ev.target.value)}
              error={e?.roomId}
              className="sm:max-w-md"
            >
              <option value="">— Chọn phòng trống —</option>
              {groupByProperty(rooms).map(([name, list]) => (
                <optgroup key={name} label={name}>
                  {list.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.code} · {formatVnd(r.baseRent)}
                      {r.status === "reserved" ? " · đã cọc" : ""}
                    </option>
                  ))}
                </optgroup>
              ))}
            </SelectField>
          )}
        </section>
      ) : null}

      {/* Keyed by room so the rent/deposit defaults follow the chosen room. */}
      <section key={roomId} className="flex flex-col gap-4">
        <h2 className="font-semibold text-zinc-900">Điều khoản</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="Ngày bắt đầu"
            name="startDate"
            type="date"
            value={startDate}
            onChange={(ev) => setStartDate(ev.target.value)}
            error={e?.startDate}
          />
          <div className="flex flex-col gap-1.5">
            <Field
              label="Ngày kết thúc"
              name="endDate"
              type="date"
              value={endDate}
              onChange={(ev) => setEndDate(ev.target.value)}
              hint="Để trống nếu không có thời hạn."
              error={e?.endDate}
            />
            <div className="flex gap-2 text-sm">
              {[6, 12].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setTerm(m)}
                  className="rounded-lg border border-[#D8CEF2] bg-[#FAF8FE] px-2.5 py-1 text-xs font-medium text-[#2B244D] transition-all duration-150 hover:-translate-y-px hover:border-[#8DB9FD] hover:bg-[#EEF5FF] active:scale-[0.98]"
                >
                  {m} tháng
                </button>
              ))}
            </div>
          </div>
          <Field
            label="Giá thuê mỗi tháng"
            name="rentAmount"
            inputMode="numeric"
            defaultValue={rentDefault}
            hint={room ? `Giá niêm yết của phòng: ${formatVnd(room.baseRent)}` : undefined}
            error={e?.rentAmount}
          />
          <Field label="Tiền cọc" name="depositAmount" inputMode="numeric" defaultValue={depositDefault} error={e?.depositAmount} />
          <Field
            label="Số người ở"
            name="occupants"
            inputMode="numeric"
            defaultValue={v?.occupants ?? String(d?.occupants ?? 1)}
            hint={room?.maxOccupants ? `Phòng tối đa ${room.maxOccupants} người. Dùng để tính dịch vụ theo đầu người.` : "Dùng để tính dịch vụ theo đầu người."}
            error={e?.occupants}
          />
        </div>
        <TextareaField label="Ghi chú hợp đồng" name="notes" rows={2} defaultValue={v?.notes ?? d?.notes ?? ""} error={e?.notes} />
      </section>

      {props.mode === "create" ? (
        <section className="flex flex-col gap-4">
          <h2 className="font-semibold text-zinc-900">Người đứng tên hợp đồng</h2>
          <RenterPicker values={v} errors={e} options={props.renterOptions} canStoreIdNumber={props.canStoreIdNumber} />
        </section>
      ) : null}

      <section className="flex flex-col gap-3">
        <h2 className="font-semibold text-zinc-900">Dịch vụ áp dụng</h2>
        {!propertyId ? (
          <p className="text-sm text-zinc-500">Chọn phòng để xem dịch vụ của nhà đó.</p>
        ) : services.length === 0 ? (
          <p className="text-sm text-zinc-500">Nhà này chưa có bảng giá dịch vụ.</p>
        ) : (
          <ul key={propertyId} className="divide-y divide-zinc-100 rounded-lg border border-zinc-200">
            {services.map((s) => (
              <ServiceRow key={s.id} service={s} values={v} picked={props.mode === "edit" ? props.picked : null} />
            ))}
          </ul>
        )}
      </section>

      <div>
        <SubmitButton pending={pending} pendingText="Đang lưu…">
          {props.mode === "create" ? "Tạo hợp đồng" : "Lưu thay đổi"}
        </SubmitButton>
      </div>
    </form>
  );
}

function ServiceRow({ service: s, values, picked }: { service: ServiceOption; values: Record<string, string> | undefined; picked: Picked[] | null }) {
  const current = picked?.find((p) => p.serviceId === s.id);
  // After a failed submit, an unticked box is simply absent from the values.
  const checked = values ? values[`svc_${s.id}`] === "on" : picked ? Boolean(current) : s.isDefault;
  const qty = values?.[`qty_${s.id}`] ?? String(current?.quantity ?? 1);
  const price = values?.[`price_${s.id}`] ?? (current?.unitPriceOverride != null ? formatNumber(current.unitPriceOverride) : "");
  const tiered = s.calcMethod === "metered_tiered";

  return (
    <li className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
      <label className="flex items-start gap-3">
        <input type="checkbox" name={`svc_${s.id}`} defaultChecked={checked} className="mt-1 size-4 accent-[#2B244D]" />
        <span>
          <span className="font-medium text-zinc-900">{s.name}</span>
          <span className="block text-sm text-zinc-500">
            {CALC_METHOD[s.calcMethod].label}
            {tiered ? "" : ` · ${formatVnd(s.unitPrice)}/${s.unitName}`}
          </span>
        </span>
      </label>
      <div className="flex gap-3 sm:w-72">
        {s.calcMethod === "per_unit" ? (
          <label className="flex w-24 flex-col gap-1 text-xs text-zinc-500">
            Số {s.unitName}
            <input
              name={`qty_${s.id}`}
              inputMode="numeric"
              defaultValue={qty}
              aria-label={`Số ${s.unitName} cho ${s.name}`}
              className="h-9 rounded-md border border-zinc-300 px-2 text-sm text-zinc-900"
            />
          </label>
        ) : null}
        {tiered ? null : (
          <label className="flex flex-1 flex-col gap-1 text-xs text-zinc-500">
            Giá riêng (nếu khác)
            <input
              name={`price_${s.id}`}
              inputMode="numeric"
              defaultValue={price}
              placeholder={formatNumber(s.unitPrice)}
              aria-label={`Giá riêng cho ${s.name}`}
              className="h-9 rounded-md border border-zinc-300 px-2 text-sm text-zinc-900"
            />
          </label>
        )}
      </div>
    </li>
  );
}

function groupByProperty(rooms: RoomOption[]): [string, RoomOption[]][] {
  const map = new Map<string, RoomOption[]>();
  for (const r of rooms) map.set(r.propertyName, [...(map.get(r.propertyName) ?? []), r]);
  return [...map.entries()];
}
