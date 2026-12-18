"use client";

import { Lock } from "lucide-react";
import { useActionState, useEffect, useRef, useState } from "react";
import { saveReadings } from "@/app/actions/billing";
import { FormError, FormSuccess, SubmitButton } from "@/components/form";
import { notify, useActionToast } from "@/components/toast";
import { parseMeterValue } from "@/lib/billing/build";
import { periodLabel } from "@/lib/billing/period";
import type { SheetRow } from "@/lib/billing/sheet";
import { formatNumber } from "@/lib/money";

const input =
  "h-11 w-full rounded-xl border bg-white px-3 text-right text-base font-medium tabular-nums text-[#1E1B3A] outline-none transition-colors focus:ring-3 disabled:bg-[#F5F2FC] disabled:text-[#6C668A] md:h-10 md:w-32 md:text-sm";
const ok = "border-[#DDD6F3] hover:border-[#8DB9FD] focus:border-[#3B74E8] focus:ring-[#8DB9FD]/30";
const bad = "border-red-500 focus:border-red-600 focus:ring-red-500/20";

export function ReadingsForm({ propertyId, period, rows }: { propertyId: string; period: string; rows: SheetRow[] }) {
  const [state, action, pending] = useActionState(saveReadings.bind(null, propertyId, period), null);
  useActionToast(state);
  const seenErrRef = useRef<typeof state>(null);
  useEffect(() => {
    if (!state || state === seenErrRef.current) return;
    seenErrRef.current = state;
    if (!state.error && state.fieldErrors) {
      notify.error("Có chỉ số chưa đúng, xem các ô viền đỏ.");
    }
  }, [state]);
  const editable = rows.some((r) => !r.locked);

  return (
    <form action={action} noValidate>
      <div className="flex flex-col gap-2 px-4 pt-4 empty:hidden sm:px-5">
        <FormError message={state?.error ?? (state?.fieldErrors ? "Có chỉ số chưa đúng, xem các ô viền đỏ." : undefined)} />
        <FormSuccess message={state?.message} />
      </div>

      {/* Desktop Column Header */}
      <div className="hidden grid-cols-[120px_1fr_140px_160px_130px] items-center gap-3 rounded-t-2xl border-b border-[#E4DDF5] bg-[#EDE8F8]/55 px-5 py-3 text-xs font-semibold text-[#4C466B] md:grid">
        <span>Phòng</span>
        <span>Dịch vụ</span>
        <span className="text-right">Chỉ số cũ</span>
        <span className="text-right">Chỉ số mới</span>
        <span className="text-right">Tiêu thụ</span>
      </div>

      {/* Single DOM per input: Card stack on mobile (<768px), aligned 5-col table rows on desktop (md+) */}
      <ul className="divide-y divide-[#EDE8F8] p-3 md:p-0">
        {rows.map((r) => {
          const key = `${r.roomId}_${r.serviceId}`;
          const curDefault = state?.values?.[`cur_${key}`] ?? (r.currentValue != null ? String(r.currentValue) : "");
          const prevDefault = state?.values?.[`prev_${key}`] ?? (r.previousValue != null ? String(r.previousValue) : "");
          return (
            <ReadingRow
              key={`${key}|${curDefault}|${prevDefault}`}
              row={r}
              name={key}
              curDefault={curDefault}
              prevDefault={prevDefault}
              errors={state?.fieldErrors}
            />
          );
        })}
      </ul>

      {editable ? (
        <div className="sticky bottom-[60px] z-20 flex flex-col gap-2.5 border-t border-[#E4DDF5] bg-white/95 px-4 py-3.5 backdrop-blur-sm sm:flex-row sm:items-center sm:gap-4 sm:px-5 md:static md:rounded-b-2xl md:bg-[#FAF8FE]">
          <SubmitButton pending={pending} pendingText="Đang lưu…" className="w-full sm:w-auto">
            Lưu chỉ số
          </SubmitButton>
          <p className="text-xs text-[#6C668A]">
            Ô để trống sẽ được bỏ qua. Chỉ số đã nằm trong hóa đơn phát hành sẽ tự động khóa.
          </p>
        </div>
      ) : null}
    </form>
  );
}

function ReadingRow({
  row: r,
  name,
  curDefault,
  prevDefault,
  errors,
}: {
  row: SheetRow;
  name: string;
  curDefault: string;
  prevDefault: string;
  errors?: Record<string, string>;
}) {
  const [cur, setCur] = useState(curDefault);
  const [prev, setPrev] = useState(prevDefault);
  const start = r.lastValue ?? parseMeterValue(prev);
  const end = parseMeterValue(cur);
  const usage = start !== null && end !== null ? Math.round((end - start) * 100) / 100 : null;
  const curErr = errors?.[`cur_${name}`];
  const prevErr = errors?.[`prev_${name}`];
  const label = `phòng ${r.roomCode}, ${r.serviceName}`;

  return (
    <li className="flex flex-col gap-3 rounded-xl border border-[#EDE8F8] bg-white p-3.5 mb-2.5 last:mb-0 md:mb-0 md:grid md:grid-cols-[120px_1fr_140px_160px_130px] md:items-start md:gap-3 md:rounded-none md:border-0 md:px-5 md:py-3.5">
      {/* Room + Service header (mobile shows consumption badge inline on top-right) */}
      <div className="flex items-center justify-between gap-2 md:contents">
        <div className="flex items-center gap-2 md:block">
          <span className="inline-flex rounded-lg bg-[#EDE8F8] px-2 py-0.5 text-sm font-semibold text-[#1E1B3A] md:bg-transparent md:p-0">
            {r.roomCode}
          </span>
          <span className="text-sm text-[#4C466B] md:hidden">
            {r.serviceName} <span className="text-[#8A83A8]">({r.unitName})</span>
          </span>
        </div>
        <div className="hidden text-sm text-[#4C466B] md:block md:pt-2">
          {r.serviceName} <span className="text-[#8A83A8]">({r.unitName})</span>
        </div>

        {/* Mobile live usage pill */}
        <span
          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold tabular-nums md:hidden ${
            usage === null
              ? "bg-[#F5F2FC] text-[#8A83A8]"
              : usage < 0
                ? "bg-red-50 text-red-700"
                : "bg-[#EEF5FF] text-[#2557B7]"
          }`}
        >
          {usage === null ? "Chưa nhập" : `${formatNumber(usage)} ${r.unitName}`}
        </span>
      </div>

      {/* Inputs: side-by-side 2-col on mobile, individual cells on desktop */}
      <div className="grid grid-cols-2 gap-3 md:contents">
        {/* Previous value */}
        <div className="flex flex-col md:items-end">
          <span className="mb-1 text-[11px] font-medium text-[#6C668A] md:hidden">Chỉ số cũ</span>
          {r.lastValue !== null ? (
            <div className="flex h-11 flex-col justify-center rounded-xl bg-[#FAF8FE] px-3 text-right md:h-auto md:bg-transparent md:px-0 md:pt-1">
              <span className="text-sm font-medium tabular-nums text-[#1E1B3A]">{formatNumber(r.lastValue)}</span>
              <span className="text-[11px] text-[#8A83A8]">kỳ {periodLabel(r.lastPeriod!)}</span>
            </div>
          ) : (
            <div className="flex flex-col gap-1 md:items-end">
              <input
                name={`prev_${name}`}
                aria-label={`Chỉ số đầu ${label}`}
                inputMode="decimal"
                autoComplete="off"
                defaultValue={prevDefault}
                onChange={(e) => setPrev(e.target.value)}
                disabled={r.locked}
                placeholder="Chỉ số đầu"
                aria-invalid={prevErr ? true : undefined}
                className={`${input} ${prevErr ? bad : ok}`}
              />
              {prevErr ? (
                <span className="text-xs text-red-700">{prevErr}</span>
              ) : (
                <span className="text-[11px] text-[#8A83A8]">kỳ đầu tiên</span>
              )}
            </div>
          )}
        </div>

        {/* Current value */}
        <div className="flex flex-col md:items-end">
          <span className="mb-1 text-[11px] font-medium text-[#6C668A] md:hidden">Chỉ số mới</span>
          <div className="flex flex-col gap-1 md:items-end">
            <input
              name={`cur_${name}`}
              aria-label={`Chỉ số mới ${label}`}
              inputMode="decimal"
              autoComplete="off"
              defaultValue={curDefault}
              onChange={(e) => setCur(e.target.value)}
              disabled={r.locked}
              placeholder="Nhập số"
              aria-invalid={curErr ? true : undefined}
              className={`${input} ${curErr ? bad : ok}`}
            />
            {curErr ? <span className="max-w-60 text-xs text-red-700">{curErr}</span> : null}
            {r.locked ? (
              <span className="inline-flex items-center gap-1 text-[11px] text-[#6C668A]">
                <Lock className="size-3" aria-hidden="true" />
                đã vào hóa đơn
              </span>
            ) : null}
          </div>
        </div>
      </div>

      {/* Desktop usage column */}
      <div
        className={`hidden pt-2 text-right text-sm tabular-nums md:block ${
          usage !== null && usage < 0 ? "font-semibold text-red-700" : usage !== null ? "font-semibold text-[#2557B7]" : "text-[#8A83A8]"
        }`}
      >
        {usage === null ? "—" : `${formatNumber(usage)} ${r.unitName}`}
      </div>
    </li>
  );
}
