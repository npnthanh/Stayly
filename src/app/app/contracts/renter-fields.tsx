"use client";

import { useState } from "react";
import Link from "next/link";
import { CheckboxField, Field, SelectField, TextareaField } from "@/components/form";

type Values = Record<string, string> | undefined;

/**
 * Renter inputs. `prefix` namespaces the names ("r_fullName") when they sit inside
 * another form, such as a contract.
 */
export function RenterFields({
  prefix = "",
  values,
  errors,
  canStoreIdNumber,
  defaults,
  idNumberMasked,
  showNotes = false,
}: {
  prefix?: string;
  values: Values;
  errors: Record<string, string> | undefined;
  canStoreIdNumber: boolean;
  defaults?: Partial<Record<"fullName" | "phone" | "dateOfBirth" | "idIssuedDate" | "permanentAddress" | "email" | "notes", string | null>>;
  /** Set when editing: the stored number is never sent to the browser, only its last digits. */
  idNumberMasked?: string | null;
  showNotes?: boolean;
}) {
  const n = (f: string) => prefix + f;
  const val = (f: keyof NonNullable<typeof defaults>) => values?.[n(f)] ?? defaults?.[f] ?? "";
  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Họ tên" name={n("fullName")} required autoComplete="off" defaultValue={val("fullName")} error={errors?.[n("fullName")]} />
        <Field
          label="Số điện thoại"
          name={n("phone")}
          type="tel"
          inputMode="tel"
          autoComplete="off"
          placeholder="0901 234 567"
          defaultValue={val("phone")}
          hint="Dùng để gửi hóa đơn và nhắc nợ qua Zalo."
          error={errors?.[n("phone")]}
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        {canStoreIdNumber ? (
          <Field
            label="Số CCCD"
            name={n("idNumber")}
            inputMode="numeric"
            autoComplete="off"
            placeholder={idNumberMasked ? `${idNumberMasked} (để trống nếu không đổi)` : "12 chữ số"}
            defaultValue={values?.[n("idNumber")] ?? ""}
            hint="Được mã hóa khi lưu."
            error={errors?.[n("idNumber")]}
          />
        ) : (
          <div className="flex flex-col gap-1.5">
            <span className="text-sm font-medium text-zinc-800">Số CCCD</span>
            <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
              Chưa cấu hình khóa mã hóa (DATA_ENCRYPTION_KEY) nên chưa lưu được CCCD.
            </p>
          </div>
        )}
        <Field label="Ngày cấp" name={n("idIssuedDate")} type="date" defaultValue={val("idIssuedDate")} error={errors?.[n("idIssuedDate")]} />
        <Field label="Ngày sinh" name={n("dateOfBirth")} type="date" defaultValue={val("dateOfBirth")} error={errors?.[n("dateOfBirth")]} />
      </div>
      {canStoreIdNumber ? (
        <div className="flex flex-col gap-2 rounded-xl border border-[#EDE8F8] bg-[#FAF8FE] px-3.5 py-3">
          <CheckboxField
            name={n("idConsent")}
            defaultChecked={values?.[n("idConsent")] === "on"}
            aria-invalid={errors?.[n("idConsent")] ? true : undefined}
            label="Người thuê đã đồng ý cho lưu số CCCD"
            hint={
              <>
                Bắt buộc khi nhập số CCCD (Luật Bảo vệ dữ liệu cá nhân). Hãy cho người thuê biết số CCCD được lưu để làm hợp đồng
                và khai báo tạm trú, và chỉ bạn cùng người trong nhà trọ xem được.{" "}
                <Link href="/privacy#nguoi-thue" target="_blank" className="font-medium text-[#3B74E8] hover:underline">
                  Chi tiết
                </Link>
              </>
            }
          />
          {errors?.[n("idConsent")] ? (
            <p role="alert" className="text-sm text-red-600">
              {errors[n("idConsent")]}
            </p>
          ) : null}
          {idNumberMasked ? (
            <CheckboxField
              name={n("clearIdNumber")}
              defaultChecked={values?.[n("clearIdNumber")] === "on"}
              label="Xóa số CCCD đã lưu"
              hint="Dùng khi người thuê rút lại đồng ý hoặc yêu cầu xóa. Để trống ô CCCD ở trên."
            />
          ) : null}
        </div>
      ) : null}
      <Field
        label="Địa chỉ thường trú"
        name={n("permanentAddress")}
        autoComplete="off"
        defaultValue={val("permanentAddress")}
        error={errors?.[n("permanentAddress")]}
      />
      <Field label="Email" name={n("email")} type="email" autoComplete="off" defaultValue={val("email")} error={errors?.[n("email")]} />
      {showNotes ? <TextareaField label="Ghi chú" name={n("notes")} rows={2} defaultValue={val("notes")} error={errors?.[n("notes")]} /> : null}
    </div>
  );
}

/** "New renter" or "someone already in the system". */
export function RenterPicker({
  values,
  errors,
  options,
  canStoreIdNumber,
}: {
  values: Values;
  errors: Record<string, string> | undefined;
  options: { id: string; fullName: string; phone: string | null }[];
  canStoreIdNumber: boolean;
}) {
  const [choice, setMode] = useState<"new" | "existing">(values?.renterMode === "existing" ? "existing" : "new");
  // The list can empty out under the form (the last candidate was just added): fall back to "new".
  const mode = options.length === 0 ? "new" : choice;
  return (
    <div className="flex flex-col gap-4">
      {/* The radios only drive the UI; this hidden input is what gets submitted, so React's
          post-action form reset cannot unset the choice. */}
      <input type="hidden" name="renterMode" value={mode} />
      {/* Remount when the fallback kicks in so the uncontrolled radios follow it (keying on the
          mode itself would drop keyboard focus on every arrow-key change). */}
      <fieldset key={options.length === 0 ? "forced" : "free"} className="flex flex-wrap gap-4 text-sm">
        <legend className="sr-only">Người thuê</legend>
        {(
          [
            ["new", "Người thuê mới"],
            ["existing", "Người đã có trong danh sách"],
          ] as const
        ).map(([key, label]) => (
          <label key={key} className="flex items-center gap-2">
            <input
              type="radio"
              name="renterModeChoice"
              value={key}
              defaultChecked={mode === key}
              onChange={() => setMode(key)}
              disabled={key === "existing" && options.length === 0}
              className="accent-[#2B244D]"
            />
            {label}
          </label>
        ))}
      </fieldset>
      {mode === "new" ? (
        <RenterFields prefix="r_" values={values} errors={errors} canStoreIdNumber={canStoreIdNumber} />
      ) : (
        <SelectField
          label="Chọn người thuê"
          name="existingRenterId"
          defaultValue={values?.existingRenterId ?? ""}
          error={errors?.existingRenterId}
        >
          <option value="">— Chọn —</option>
          {options.map((o) => (
            <option key={o.id} value={o.id}>
              {o.fullName}
              {o.phone ? ` · ${o.phone}` : ""}
            </option>
          ))}
        </SelectField>
      )}
    </div>
  );
}
