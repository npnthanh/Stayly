"use client";

import { useRouter } from "next/navigation";
import { useActionState, useEffect, useState } from "react";
import { createBillingOrder } from "@/app/actions/subscription";
import { FormError, SubmitButton } from "@/components/form";
import { formatVnd } from "@/lib/money";

export type PlanOption = { id: string; name: string; maxRooms: number | null; priceMonthly: number; disabledReason: string | null };
export type TermOption = { months: number; label: string; discount: number };

export function OrderForm({
  plans,
  terms,
  prices,
  defaultPlanId,
  hasPending,
}: {
  plans: PlanOption[];
  terms: TermOption[];
  /** prices[planId][months] */
  prices: Record<string, Record<number, number>>;
  defaultPlanId: string | null;
  hasPending: boolean;
}) {
  const [state, action, pending] = useActionState(createBillingOrder, null);
  const firstOk = plans.find((p) => !p.disabledReason)?.id ?? "";
  const [planId, setPlanId] = useState(plans.some((p) => p.id === defaultPlanId && !p.disabledReason) ? defaultPlanId! : firstOk);
  const [months, setMonths] = useState(terms[0].months);
  const total = prices[planId]?.[months] ?? 0;
  const full = (plans.find((p) => p.id === planId)?.priceMonthly ?? 0) * months;

  return (
    <form action={action} className="flex flex-col gap-5">
      <FormError message={state?.error} />
      <fieldset>
        <legend className="mb-2 text-sm font-semibold text-[#1E1B3A]">Gói</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          {plans.map((p) => (
            <label
              key={p.id}
              className={`flex cursor-pointer flex-col gap-1 rounded-xl border p-4 transition-colors ${
                p.disabledReason
                  ? "cursor-not-allowed border-[#E4DDF5] bg-[#FAF8FE] opacity-60"
                  : planId === p.id
                    ? "border-[#3B74E8] bg-[#EEF5FF] ring-2 ring-[#8DB9FD]/50"
                    : "border-[#DDD6F3] bg-white hover:border-[#8DB9FD]"
              }`}
            >
              <span className="flex items-center gap-2">
                <input
                  type="radio"
                  name="planId"
                  value={p.id}
                  checked={planId === p.id}
                  disabled={p.disabledReason !== null}
                  onChange={() => setPlanId(p.id)}
                  className="accent-[#2B244D]"
                />
                <span className="font-semibold text-[#1E1B3A]">{p.name}</span>
              </span>
              <span className="text-sm text-[#4C466B]">
                {formatVnd(p.priceMonthly)}/tháng · {p.maxRooms === null ? "không giới hạn phòng" : `tối đa ${p.maxRooms} phòng`}
              </span>
              {p.disabledReason ? <span className="text-xs text-[#B4472A]">{p.disabledReason}</span> : null}
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="mb-2 text-sm font-semibold text-[#1E1B3A]">Trả trước</legend>
        <div className="flex flex-wrap gap-2">
          {terms.map((t) => (
            <label
              key={t.months}
              className={`flex cursor-pointer items-center gap-2 rounded-xl border px-4 py-2.5 text-sm transition-colors ${
                months === t.months ? "border-[#3B74E8] bg-[#EEF5FF] ring-2 ring-[#8DB9FD]/50" : "border-[#DDD6F3] bg-white hover:border-[#8DB9FD]"
              }`}
            >
              <input type="radio" name="months" value={t.months} checked={months === t.months} onChange={() => setMonths(t.months)} className="accent-[#2B244D]" />
              <span className="font-medium text-[#1E1B3A]">{t.label}</span>
              {t.discount ? <span className="rounded-full bg-[#FDE6DC] px-2 py-0.5 text-xs font-semibold text-[#8A3617]">−{Math.round(t.discount * 100)}%</span> : null}
            </label>
          ))}
        </div>
      </fieldset>

      <div className="flex flex-col gap-3 rounded-xl bg-[#F5F2FC] p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm text-[#4C466B]">Cần chuyển</p>
          <p className="text-2xl font-semibold tabular-nums text-[#1E1B3A]">{formatVnd(total)}</p>
          {full > total ? <p className="text-xs text-[#4C466B]">Tiết kiệm {formatVnd(full - total)} so với trả từng tháng</p> : null}
        </div>
        <SubmitButton pending={pending} pendingText="Đang tạo…">
          {hasPending ? "Tạo mã mới" : "Tạo mã thanh toán"}
        </SubmitButton>
      </div>
    </form>
  );
}

/** While an order waits for its transfer, re-reads the page so it updates once SePay reports the payment. */
export function AutoRefresh({ seconds = 8, forMinutes = 15 }: { seconds?: number; forMinutes?: number }) {
  const router = useRouter();
  useEffect(() => {
    const started = Date.now();
    const id = setInterval(() => {
      if (document.visibilityState !== "visible") return;
      if (Date.now() - started > forMinutes * 60_000) return clearInterval(id);
      router.refresh();
    }, seconds * 1000);
    return () => clearInterval(id);
  }, [router, seconds, forMinutes]);
  return null;
}
