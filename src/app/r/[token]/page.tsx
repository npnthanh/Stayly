import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PAYMENT_METHOD } from "@/lib/billing/labels";
import { periodLabel } from "@/lib/billing/period";
import { getRenterPortal } from "@/lib/contracts/portal";
import { formatVnd } from "@/lib/money";
import { formatDate } from "@/lib/renters/normalize";
import { formatDay, todayInVietnam } from "@/lib/time";

// The token in the URL is the only key to this page: keep it out of search engines
// and out of the Referer sent to other sites.
export const metadata: Metadata = {
  title: "Phòng của bạn",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function RenterPortalPage({ params }: PageProps<"/r/[token]">) {
  return (
    <main className="flex flex-1 justify-center bg-zinc-50 px-4 py-8 sm:py-12">
      <div className="w-full max-w-lg">
        <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-zinc-100" aria-hidden="true" />}>
          <RenterPortal params={params} />
        </Suspense>
        <p className="mt-6 text-center text-xs text-zinc-400">Trang gửi qua Stayly</p>
      </div>
    </main>
  );
}

async function RenterPortal({ params }: { params: Promise<{ token: string }> }) {
  const data = await getRenterPortal((await params).token);
  if (!data) notFound();
  const { contract: c, invoices, payments } = data;
  const today = todayInVietnam();

  const rows = invoices.map((i) => {
    const owed = i.status === "paid" ? 0 : i.total - i.paidAmount;
    return { ...i, owed, overdue: owed > 0 && i.dueDate !== null && i.dueDate < today };
  });
  const totalOwed = rows.reduce((sum, i) => sum + i.owed, 0);
  const unpaid = rows.filter((i) => i.owed > 0);
  const overdue = unpaid.filter((i) => i.overdue);
  const ended = c.status === "ended" || c.status === "terminated";

  return (
    <div className="flex flex-col gap-4">
      <header className="rounded-2xl border border-zinc-200 bg-white px-5 py-5 shadow-sm">
        <p className="text-sm font-medium text-emerald-800">{c.workspaceName}</p>
        <h1 className="mt-1 text-xl font-semibold text-zinc-900">Phòng {c.roomCode}</h1>
        <p className="text-sm text-zinc-600">
          {c.propertyName}
          {c.propertyAddress ? `, ${c.propertyAddress}` : ""}
        </p>
        <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
          {data.renterName ? (
            <div className="col-span-2">
              <dt className="text-zinc-500">Người đứng tên</dt>
              <dd className="text-zinc-900">{data.renterName}</dd>
            </div>
          ) : null}
          <div>
            <dt className="text-zinc-500">Thời hạn</dt>
            <dd className="text-zinc-900">
              {formatDate(c.startDate)} – {c.endDate ? formatDate(c.endDate) : "không thời hạn"}
            </dd>
          </div>
          <div>
            <dt className="text-zinc-500">Tiền phòng</dt>
            <dd className="tabular-nums text-zinc-900">{formatVnd(c.rentAmount)}/tháng</dd>
          </div>
        </dl>
        <p className="mt-3 text-xs text-zinc-500">Hợp đồng {c.code}</p>
        {ended ? (
          <p role="status" className="mt-3 rounded-lg bg-zinc-100 px-3 py-2 text-sm text-zinc-700">
            Hợp đồng đã kết thúc{c.moveOutDate ? ` (trả phòng ngày ${formatDate(c.moveOutDate)})` : ""}.
          </p>
        ) : null}
      </header>

      <section
        aria-labelledby="owed-heading"
        className={`rounded-2xl border px-5 py-5 shadow-sm ${totalOwed > 0 ? "border-zinc-200 bg-white" : "border-emerald-200 bg-emerald-50"}`}
      >
        {totalOwed > 0 ? (
          <>
            <div className="flex items-baseline justify-between gap-3">
              <h2 id="owed-heading" className="text-sm font-medium text-zinc-600">
                Còn phải trả
              </h2>
              <p className="text-2xl font-semibold tabular-nums text-zinc-900">{formatVnd(totalOwed)}</p>
            </div>
            <p className={`mt-1 text-right text-sm ${overdue.length ? "font-medium text-red-700" : "text-zinc-600"}`}>
              {unpaid.length} hóa đơn chưa trả xong{overdue.length ? `, ${overdue.length} đã quá hạn` : ""}
            </p>
            <p className="mt-3 text-sm text-zinc-600">Bấm vào từng hóa đơn bên dưới để xem chi tiết và quét mã QR chuyển khoản.</p>
          </>
        ) : (
          <h2 id="owed-heading" className="text-sm font-medium text-emerald-800">
            Không còn khoản nào cần trả. Cảm ơn bạn!
          </h2>
        )}
      </section>

      <section aria-labelledby="invoices-heading" className="rounded-2xl border border-zinc-200 bg-white shadow-sm">
        <h2 id="invoices-heading" className="border-b border-zinc-200 px-5 py-4 font-semibold text-zinc-900">
          Hóa đơn
        </h2>
        {rows.length ? (
          <ul className="divide-y divide-zinc-100">
            {rows.map((i) => (
              <li key={i.code}>
                <Link
                  href={`/i/${i.publicToken}`}
                  className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-zinc-50"
                >
                  <span>
                    <span className="block font-medium text-zinc-900">Kỳ {periodLabel(i.period)}</span>
                    <span className="block text-sm text-zinc-500">
                      {i.code}
                      {i.owed > 0 && i.dueDate ? ` · hạn ${formatDate(i.dueDate)}` : ""}
                    </span>
                  </span>
                  <span className="text-right">
                    <span className="block tabular-nums text-zinc-900">{formatVnd(i.total)}</span>
                    <InvoiceState owed={i.owed} total={i.total} overdue={i.overdue} />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="px-5 py-4 text-sm text-zinc-500">Chưa có hóa đơn nào.</p>
        )}
      </section>

      {payments.length ? (
        <section aria-labelledby="payments-heading" className="rounded-2xl border border-zinc-200 bg-white shadow-sm">
          <h2 id="payments-heading" className="border-b border-zinc-200 px-5 py-4 font-semibold text-zinc-900">
            Đã trả
          </h2>
          <ul className="divide-y divide-zinc-100 text-sm">
            {payments.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-3 px-5 py-3">
                <span>
                  <span className="block text-zinc-900">{formatDay(p.paidAt)}</span>
                  <span className="block text-zinc-500">
                    Kỳ {periodLabel(p.invoicePeriod)} · {PAYMENT_METHOD[p.method]}
                  </span>
                </span>
                <span className="tabular-nums font-medium text-emerald-700">{formatVnd(p.amount)}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

function InvoiceState({ owed, total, overdue }: { owed: number; total: number; overdue: boolean }) {
  if (owed <= 0) return <span className="block text-xs font-medium text-emerald-700">Đã trả</span>;
  const tone = overdue ? "text-red-700" : "text-amber-700";
  const label = overdue ? "Quá hạn" : "Chưa trả";
  return (
    <span className={`block text-xs font-medium ${tone}`}>
      {owed >= total ? label : overdue ? `Quá hạn · còn ${formatVnd(owed)}` : `Còn ${formatVnd(owed)}`}
    </span>
  );
}
