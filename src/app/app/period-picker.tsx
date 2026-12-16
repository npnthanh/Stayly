import Link from "next/link";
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
    <div className="mb-5 flex flex-wrap items-center gap-3">
      <div className="inline-flex items-center rounded-lg border border-zinc-300 bg-white">
        <Link href={href(shiftPeriod(period, -1))} className="px-3 py-2 text-zinc-600 hover:text-zinc-900" aria-label="Tháng trước">
          ‹
        </Link>
        <span className="min-w-24 px-2 text-center font-medium tabular-nums text-zinc-900">Kỳ {periodLabel(period)}</span>
        <Link href={href(shiftPeriod(period, 1))} className="px-3 py-2 text-zinc-600 hover:text-zinc-900" aria-label="Tháng sau">
          ›
        </Link>
      </div>
      <form method="get" action={basePath} className="flex flex-wrap items-center gap-2">
        {Object.entries(extra).map(([k, v]) => (
          <input key={k} type="hidden" name={k} value={v} />
        ))}
        {properties && properties.length > 1 ? (
          <>
            <label htmlFor="pp-property" className="sr-only">
              Nhà
            </label>
            <select
              id="pp-property"
              name="property"
              defaultValue={propertyId}
              key={propertyId}
              className="h-10 rounded-lg border border-zinc-300 bg-white px-3 text-sm"
            >
              {properties.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </>
        ) : propertyId ? (
          <input type="hidden" name="property" value={propertyId} />
        ) : null}
        <label htmlFor="pp-period" className="sr-only">
          Tháng
        </label>
        <input
          id="pp-period"
          type="month"
          name="period"
          defaultValue={periodParam(period)}
          key={period}
          className="h-10 rounded-lg border border-zinc-300 bg-white px-3 text-sm"
        />
        <button type="submit" className="h-10 rounded-lg border border-zinc-300 bg-white px-3 text-sm font-medium text-zinc-800 hover:bg-zinc-50">
          Xem
        </button>
      </form>
    </div>
  );
}
