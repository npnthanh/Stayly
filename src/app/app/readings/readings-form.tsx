"use client";

import { useActionState, useState } from "react";
import { saveReadings } from "@/app/actions/billing";
import { FormError, FormSuccess, SubmitButton } from "@/components/form";
import { parseMeterValue } from "@/lib/billing/build";
import { periodLabel } from "@/lib/billing/period";
import type { SheetRow } from "@/lib/billing/sheet";
import { formatNumber } from "@/lib/money";

const input =
  "h-10 w-28 rounded-lg border px-2 text-right tabular-nums focus:outline-none focus:ring-2 disabled:bg-zinc-50 disabled:text-zinc-500";
const ok = "border-zinc-300 focus:border-emerald-600 focus:ring-emerald-600/20";
const bad = "border-red-500 focus:border-red-600 focus:ring-red-600/20";

export function ReadingsForm({ propertyId, period, rows }: { propertyId: string; period: string; rows: SheetRow[] }) {
  const [state, action, pending] = useActionState(saveReadings.bind(null, propertyId, period), null);
  const editable = rows.some((r) => !r.locked);

  return (
    <form action={action} noValidate>
      <div className="flex flex-col gap-2 px-5 pt-4 empty:hidden">
        <FormError message={state?.error ?? (state?.fieldErrors ? "Có chỉ số chưa đúng, xem các ô viền đỏ." : undefined)} />
        <FormSuccess message={state?.message} />
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-zinc-50 text-left text-zinc-500">
            <tr>
              <th scope="col" className="px-5 py-2.5 font-medium">Phòng</th>
              <th scope="col" className="px-3 py-2.5 font-medium">Dịch vụ</th>
              <th scope="col" className="px-3 py-2.5 text-right font-medium">Chỉ số cũ</th>
              <th scope="col" className="px-3 py-2.5 text-right font-medium">Chỉ số mới</th>
              <th scope="col" className="px-5 py-2.5 text-right font-medium">Tiêu thụ</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100">
            {rows.map((r) => {
              const key = `${r.roomId}_${r.serviceId}`;
              const curDefault = state?.values?.[`cur_${key}`] ?? (r.currentValue != null ? String(r.currentValue) : "");
              const prevDefault = state?.values?.[`prev_${key}`] ?? (r.previousValue != null ? String(r.previousValue) : "");
              return (
                // Remount when the saved values change, so the live usage starts from them.
                <Row
                  key={`${key}|${curDefault}|${prevDefault}`}
                  row={r}
                  name={key}
                  curDefault={curDefault}
                  prevDefault={prevDefault}
                  errors={state?.fieldErrors}
                />
              );
            })}
          </tbody>
        </table>
      </div>
      {editable ? (
        <div className="flex items-center gap-4 border-t border-zinc-200 px-5 py-4">
          <SubmitButton pending={pending} pendingText="Đang lưu…">
            Lưu chỉ số
          </SubmitButton>
          <p className="text-sm text-zinc-500">Ô để trống thì bỏ qua. Chỉ số đã nằm trong hóa đơn đã phát hành thì không sửa được.</p>
        </div>
      ) : null}
    </form>
  );
}

function Row({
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
    <tr className="align-top">
      <td className="px-5 py-3 font-medium text-zinc-900">{r.roomCode}</td>
      <td className="px-3 py-3 text-zinc-700">
        {r.serviceName} <span className="text-zinc-400">({r.unitName})</span>
      </td>
      <td className="px-3 py-3 text-right">
        {r.lastValue !== null ? (
          <span className="tabular-nums text-zinc-700">
            {formatNumber(r.lastValue)}
            <span className="block text-xs text-zinc-400">kỳ {periodLabel(r.lastPeriod!)}</span>
          </span>
        ) : (
          <div className="inline-flex flex-col items-end gap-1">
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
            {prevErr ? <span className="text-xs text-red-700">{prevErr}</span> : <span className="text-xs text-zinc-400">kỳ đầu tiên</span>}
          </div>
        )}
      </td>
      <td className="px-3 py-3 text-right">
        <div className="inline-flex flex-col items-end gap-1">
          <input
            name={`cur_${name}`}
            aria-label={`Chỉ số mới ${label}`}
            inputMode="decimal"
            autoComplete="off"
            defaultValue={curDefault}
            onChange={(e) => setCur(e.target.value)}
            disabled={r.locked}
            aria-invalid={curErr ? true : undefined}
            className={`${input} ${curErr ? bad : ok}`}
          />
          {curErr ? <span className="max-w-60 text-xs text-red-700">{curErr}</span> : null}
          {r.locked ? <span className="text-xs text-zinc-500">đã vào hóa đơn</span> : null}
        </div>
      </td>
      <td
        className={`px-5 py-3 text-right tabular-nums ${usage !== null && usage < 0 ? "font-medium text-red-700" : "text-zinc-900"}`}
      >
        {usage === null ? "—" : `${formatNumber(usage)} ${r.unitName}`}
      </td>
    </tr>
  );
}
