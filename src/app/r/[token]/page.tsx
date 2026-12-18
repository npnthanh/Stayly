import { ArrowRight, CheckCircle2, Receipt } from "lucide-react";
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
    <main className="stayly-atmosphere flex min-h-dvh flex-1 justify-center px-3.5 py-6 sm:px-4 sm:py-12">
      <div className="w-full max-w-lg">
        <Suspense fallback={<div className="h-[520px] animate-pulse rounded-2xl bg-[#EDE8F8]" aria-hidden="true" />}>
          <RenterPortal params={params} />
        </Suspense>
        <p className="mt-6 text-center text-xs text-[#6C668A]">
          Trang thông tin phòng gửi qua Stayly ·{" "}
          <Link href="/privacy#nguoi-thue" className="underline hover:text-[#1E1B3A]">
            Dữ liệu của bạn được bảo vệ thế nào
          </Link>
        </p>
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
      <header className="overflow-hidden rounded-2xl border border-[#DDD6F3] bg-white">
        <div className="bg-[#2B244D] px-5 py-5 text-white sm:px-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-[#8DB9FD]">{c.workspaceName}</p>
              <h1 className="mt-1 text-xl font-semibold tracking-tight">Phòng {c.roomCode}</h1>
            </div>
            <span className="rounded-xl bg-white/12 px-2.5 py-1 font-mono text-xs font-medium text-[#F5B69E]">
              {c.code}
            </span>
          </div>
          <p className="mt-1.5 text-sm text-[#D6D0EB]">
            {c.propertyName}
            {c.propertyAddress ? `, ${c.propertyAddress}` : ""}
          </p>
        </div>

        <div className="px-5 py-4 sm:px-6">
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
            {data.renterName ? (
              <div className="col-span-2">
                <dt className="text-xs text-[#6C668A]">Người đứng tên</dt>
                <dd className="mt-0.5 font-medium text-[#1E1B3A]">{data.renterName}</dd>
              </div>
            ) : null}
            <div>
              <dt className="text-xs text-[#6C668A]">Thời hạn hợp đồng</dt>
              <dd className="mt-0.5 text-[#1E1B3A]">
                {formatDate(c.startDate)} – {c.endDate ? formatDate(c.endDate) : "không thời hạn"}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[#6C668A]">Tiền phòng</dt>
              <dd className="mt-0.5 font-semibold tabular-nums text-[#1E1B3A]">{formatVnd(c.rentAmount)}/tháng</dd>
            </div>
          </dl>
          {ended ? (
            <p role="status" className="mt-4 rounded-xl bg-[#EDE8F8] px-3.5 py-2.5 text-xs font-medium text-[#2B244D]">
              Hợp đồng đã kết thúc{c.moveOutDate ? ` (trả phòng ngày ${formatDate(c.moveOutDate)})` : ""}.
            </p>
          ) : null}
        </div>
      </header>

      <section
        aria-labelledby="owed-heading"
        className={`rounded-2xl border px-5 py-5 sm:px-6 ${
          totalOwed > 0 ? "border-[#F5D2C4] bg-[#FFF6F2]" : "border-emerald-200 bg-emerald-50"
        }`}
      >
        {totalOwed > 0 ? (
          <>
            <div className="flex items-baseline justify-between gap-3">
              <h2 id="owed-heading" className="text-xs font-semibold text-[#7A5447]">
                Tổng còn phải trả
              </h2>
              <p className="text-2xl font-semibold tabular-nums text-[#1E1B3A]">{formatVnd(totalOwed)}</p>
            </div>
            <p className={`mt-1 text-right text-xs ${overdue.length ? "font-semibold text-red-700" : "text-[#7A5447]"}`}>
              {unpaid.length} hóa đơn chưa trả xong{overdue.length ? `, ${overdue.length} đã quá hạn` : ""}
            </p>
            <p className="mt-3 text-xs leading-relaxed text-[#5E587A]">
              Chạm vào từng hóa đơn bên dưới để xem chi tiết các khoản và quét mã VietQR chuyển khoản.
            </p>
          </>
        ) : (
          <div className="flex items-center gap-2.5 text-sm font-medium text-emerald-900">
            <CheckCircle2 className="size-4 shrink-0 text-emerald-600" aria-hidden="true" />
            <h2 id="owed-heading">Không còn khoản nào cần trả. Cảm ơn bạn!</h2>
          </div>
        )}
      </section>

      <section aria-labelledby="invoices-heading" className="overflow-hidden rounded-2xl border border-[#E4DDF5] bg-white">
        <div className="flex items-center gap-2 border-b border-[#EDE8F8] bg-[#FAF8FE] px-5 py-3.5 sm:px-6">
          <Receipt className="size-4 text-[#3B74E8]" strokeWidth={1.75} aria-hidden="true" />
          <h2 id="invoices-heading" className="text-sm font-semibold text-[#1E1B3A]">
            Hóa đơn các kỳ
          </h2>
        </div>
        {rows.length ? (
          <ul className="divide-y divide-[#F0ECFA]">
            {rows.map((i) => (
              <li key={i.code}>
                <Link
                  href={`/i/${i.publicToken}`}
                  className="flex min-h-16 items-center justify-between gap-3 px-5 py-3.5 transition-colors hover:bg-[#FAF8FE] sm:px-6"
                >
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold text-[#1E1B3A]">Kỳ {periodLabel(i.period)}</span>
                    <span className="block text-xs text-[#6C668A]">
                      <span className="font-mono">{i.code}</span>
                      {i.owed > 0 && i.dueDate ? ` · hạn ${formatDate(i.dueDate)}` : ""}
                    </span>
                  </span>
                  <span className="flex shrink-0 items-center gap-2.5 text-right">
                    <span>
                      <span className="block text-sm font-semibold tabular-nums text-[#1E1B3A]">{formatVnd(i.total)}</span>
                      <InvoiceState owed={i.owed} total={i.total} overdue={i.overdue} />
                    </span>
                    <ArrowRight className="size-4 text-[#8A83A8]" aria-hidden="true" />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="px-5 py-6 text-center text-sm text-[#6C668A]">Chưa có hóa đơn nào.</p>
        )}
      </section>

      {payments.length ? (
        <section aria-labelledby="payments-heading" className="overflow-hidden rounded-2xl border border-[#E4DDF5] bg-white">
          <h2 id="payments-heading" className="border-b border-[#EDE8F8] bg-[#FAF8FE] px-5 py-3.5 text-sm font-semibold text-[#1E1B3A] sm:px-6">
            Lịch sử đã thanh toán
          </h2>
          <ul className="divide-y divide-[#F0ECFA] text-sm">
            {payments.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-3 px-5 py-3 sm:px-6">
                <span>
                  <span className="block font-medium text-[#1E1B3A]">{formatDay(p.paidAt)}</span>
                  <span className="block text-xs text-[#6C668A]">
                    Kỳ {periodLabel(p.invoicePeriod)} · {PAYMENT_METHOD[p.method]}
                  </span>
                </span>
                <span className="font-semibold tabular-nums text-emerald-700">{formatVnd(p.amount)}</span>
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
  const tone = overdue ? "text-red-700" : "text-[#9C3F1E]";
  const label = overdue ? "Quá hạn" : "Chưa trả";
  return (
    <span className={`block text-xs font-medium ${tone}`}>
      {owed >= total ? label : overdue ? `Quá hạn · còn ${formatVnd(owed)}` : `Còn ${formatVnd(owed)}`}
    </span>
  );
}
