"use client";

import { useActionState, useEffect, useRef } from "react";
import type { FormState } from "@/app/actions/form-state";
import { generateInvoices } from "@/app/actions/billing";
import { FormError, FormSuccess } from "@/components/form";
import { notify, useActionToast } from "@/components/toast";
import { periodLabel, periodParam } from "@/lib/billing/period";

const secondary =
  "inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[#D8CEF2] bg-white px-4 text-sm font-medium text-[#2B244D] transition-all duration-150 hover:-translate-y-px hover:border-[#8DB9FD] hover:bg-[#EEF5FF] hover:shadow-[0_4px_12px_-6px_rgba(59,116,232,0.35)] active:translate-y-0 active:scale-[0.98] disabled:cursor-wait disabled:opacity-60";
const primary =
  "inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-[#2B244D] px-4 text-sm font-medium text-white shadow-[0_1px_2px_rgba(30,27,58,0.14)] transition-all duration-150 hover:-translate-y-px hover:bg-[#1E173B] hover:shadow-[0_6px_16px_-6px_rgba(43,36,77,0.5)] active:translate-y-0 active:scale-[0.98] disabled:cursor-wait disabled:opacity-70";

export function GenerateInvoicesForm({ period }: { period: string }) {
  const [state, action, pending] = useActionState(generateInvoices, null);
  const seenRef = useRef<typeof state>(null);
  useEffect(() => {
    if (!state || state === seenRef.current) return;
    seenRef.current = state;
    if (state.error) {
      notify.error(state.error);
    } else if (state.created !== undefined) {
      if (state.created > 0) {
        notify.success(`Đã tạo ${state.created} hóa đơn nháp.`);
      } else if (state.skipped?.length) {
        notify.info(`Chưa tạo được hóa đơn mới (bỏ qua ${state.skipped.length} phòng).`);
      } else {
        notify.info("Mọi hợp đồng của kỳ này đã có hóa đơn.");
      }
    }
  }, [state]);
  const shown = state?.period === period ? state : null;
  return (
    <form action={action} className="flex flex-col gap-3">
      <input type="hidden" name="period" value={periodParam(period)} />
      <div>
        <button type="submit" disabled={pending} className={primary}>
          {pending ? "Đang tạo…" : `Tạo hóa đơn kỳ ${periodLabel(period)}`}
        </button>
      </div>
      <FormError message={state?.error} />
      {shown?.created !== undefined ? (
        <FormSuccess
          message={
            shown.created
              ? `Đã tạo ${shown.created} hóa đơn nháp. Xem lại rồi phát hành.`
              : shown.skipped?.length
                ? "Chưa tạo được hóa đơn nào."
                : "Mọi hợp đồng của kỳ này đã có hóa đơn."
          }
        />
      ) : null}
      {shown?.skipped?.length ? (
        <div role="alert" className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">
          <p className="font-medium">Bỏ qua {shown.skipped.length} phòng:</p>
          <ul className="mt-1 list-disc pl-5">
            {shown.skipped.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
        </div>
      ) : null}
    </form>
  );
}

/** A one-click action (issue, recalculate…) with its own pending state and message. */
export function ActionButton({
  action,
  children,
  pendingText,
  variant = "secondary",
  confirm,
}: {
  action: () => Promise<FormState>;
  children: React.ReactNode;
  pendingText: string;
  variant?: "primary" | "secondary" | "danger";
  /** Ask before running; shown next to the button instead of a browser dialog. */
  confirm?: string;
}) {
  const [state, run, pending] = useActionState(async () => action(), null);
  useActionToast(state);
  const cls =
    variant === "primary"
      ? primary
      : variant === "danger"
        ? "inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-red-200 bg-red-50/70 px-4 text-sm font-medium text-red-700 transition-all duration-150 hover:-translate-y-px hover:border-red-600 hover:bg-red-600 hover:text-white hover:shadow-[0_4px_12px_-6px_rgba(220,38,38,0.45)] active:translate-y-0 active:scale-[0.98] disabled:opacity-60"
        : secondary;
  return (
    <form action={run} className="flex flex-col gap-2">
      {confirm ? (
        <details className="group">
          <summary className={`${cls} inline-flex cursor-pointer list-none items-center`}>{children}</summary>
          <div className="mt-2 flex flex-wrap items-center gap-2 rounded-xl border border-[#EDE8F8] bg-[#FAF8FE] p-3 text-sm text-[#4C466B]">
            <span>{confirm}</span>
            <button type="submit" disabled={pending} className={cls}>
              {pending ? pendingText : "Xác nhận"}
            </button>
          </div>
        </details>
      ) : (
        <div>
          <button type="submit" disabled={pending} className={cls}>
            {pending ? pendingText : children}
          </button>
        </div>
      )}
      <FormError message={state?.error} />
      <FormSuccess message={state?.message} />
    </form>
  );
}
