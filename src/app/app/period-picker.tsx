import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { CustomMonthPicker } from "@/components/custom-month-picker";
import { CustomSelect } from "@/components/custom-select";
import { periodLabel, periodParam, shiftPeriod } from "@/lib/billing/period";

/**
 * Month switcher made of plain links and a GET form, so it works before JavaScript
 * loads. `extra` keeps the other query parameters of the page.
 */
export function PeriodPicker({
  basePath,
  period,
  extra = {},
  properties,
  propertyId,
}: {
  basePath: string;
  period: string;
  extra?: Record<string, string>;
  properties?: { id: string; name: string }[];
  propertyId?: string;
}) {
  const href = (p: string) => {
    const q = new URLSearchParams({ ...extra, ...(propertyId ? { property: propertyId } : {}), period: periodParam(p) });
    return `${basePath}?${q}`;
  };
  return (
    <div className="mb-5 flex flex-wrap items-center gap-2.5">
      <div className="inline-flex h-10 items-center rounded-xl border border-[#DDD6F3] bg-white p-0.5">
        <Link
          href={href(shiftPeriod(period, -1))}
          className="flex size-9 items-center justify-center rounded-lg text-[#5E587A] transition-colors hover:bg-[#EDE8F8] hover:text-[#1E1B3A]"
          aria-label="Tháng trước"
        >
          <ChevronLeft className="size-4" strokeWidth={2} />
        </Link>
        <span className="min-w-26 px-2 text-center text-sm font-semibold tabular-nums text-[#1E1B3A]">
          Kỳ {periodLabel(period)}
        </span>
        <Link
          href={href(shiftPeriod(period, 1))}
          className="flex size-9 items-center justify-center rounded-lg text-[#5E587A] transition-colors hover:bg-[#EDE8F8] hover:text-[#1E1B3A]"
          aria-label="Tháng sau"
        >
          <ChevronRight className="size-4" strokeWidth={2} />
        </Link>
      </div>
      <form method="get" action={basePath} className="flex flex-wrap items-center gap-2">
        {Object.entries(extra).map(([k, v]) => (
          <input key={k} type="hidden" name={k} value={v} />
        ))}
        {properties && properties.length > 1 ? (
          <div className="min-w-44">
            <label htmlFor="pp-property" className="sr-only">
              Nhà
            </label>
            <CustomSelect
              id="pp-property"
              name="property"
              defaultValue={propertyId}
              key={propertyId}
              aria-label="Chọn nhà"
              className="!h-10"
              options={properties.map((p) => ({ value: p.id, label: p.name }))}
            />
          </div>
        ) : propertyId ? (
          <input type="hidden" name="property" value={propertyId} />
        ) : null}
        <label htmlFor="pp-period" className="sr-only">
          Tháng
        </label>
        <CustomMonthPicker id="pp-period" name="period" defaultValue={periodParam(period)} key={period} />
        <button
          type="submit"
          className="h-10 rounded-xl border border-[#D8CEF2] bg-white px-4 text-sm font-medium text-[#2B244D] transition-all duration-150 hover:-translate-y-px hover:border-[#8DB9FD] hover:bg-[#EEF5FF] hover:shadow-[0_4px_12px_-6px_rgba(59,116,232,0.35)] active:translate-y-0 active:scale-[0.98]"
        >
          Xem
        </button>
      </form>
    </div>
  );
}
