import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CopyButton } from "@/components/copy-button";
import { periodLabel } from "@/lib/billing/period";
import { getPublicInvoice } from "@/lib/billing/public";
import { formatNumber, formatVnd } from "@/lib/money";
import { vietQrImageUrl } from "@/lib/payments/reference";
import { formatDate } from "@/lib/renters/normalize";
import { todayInVietnam } from "@/lib/time";

// The token in the URL is the only key to this page: keep it out of search engines
// and out of the Referer sent to other sites (the QR image is served by vietqr.io).
export const metadata: Metadata = {
  title: "Hóa đơn tiền phòng",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function PublicInvoicePage({ params }: PageProps<"/i/[token]">) {
  return (
    <main className="flex flex-1 justify-center bg-zinc-50 px-4 py-8 sm:py-12">
      <div className="w-full max-w-lg">
        <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-zinc-100" aria-hidden="true" />}>
          <PublicInvoice params={params} />
        </Suspense>
        <p className="mt-6 text-center text-xs text-zinc-400">Hóa đơn gửi qua Stayly</p>
      </div>
    </main>
  );
}

async function PublicInvoice({ params }: { params: Promise<{ token: string }> }) {
  const data = await getPublicInvoice((await params).token);
  if (!data) notFound();
  const { invoice: inv, lines, bank } = data;
  const today = todayInVietnam();
  const owed = inv.status === "void" ? 0 : inv.total - inv.paidAmount;
  const overdue = owed > 0 && inv.dueDate !== null && inv.dueDate < today;

  return (
    <article className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm">
      <header className="border-b border-zinc-200 px-5 py-5">
        <p className="text-sm font-medium text-emerald-800">{inv.workspaceName}</p>
        <h1 className="mt-1 text-xl font-semibold text-zinc-900">Hóa đơn tiền phòng kỳ {periodLabel(inv.period)}</h1>
        <p className="mt-1 text-sm text-zinc-600">
          Phòng {inv.roomCode} · {inv.propertyName}
          {inv.propertyAddress ? `, ${inv.propertyAddress}` : ""}
        </p>
        {data.renterName ? <p className="text-sm text-zinc-600">Người thuê: {data.renterName}</p> : null}
        <p className="mt-1 text-xs text-zinc-500">
          {inv.code}
          {inv.issueDate ? ` · lập ngày ${formatDate(inv.issueDate)}` : ""}
        </p>
      </header>

      {inv.status === "void" ? (
        <p role="status" className="bg-red-50 px-5 py-4 text-sm font-medium text-red-800">
          Hóa đơn này đã được hủy. Vui lòng không thanh toán theo hóa đơn này.
        </p>
      ) : owed <= 0 ? (
        <p role="status" className="bg-emerald-50 px-5 py-4 text-sm font-medium text-emerald-800">
          Đã thanh toán đủ. Cảm ơn bạn!
        </p>
      ) : (
        <section aria-labelledby="pay-heading" className="border-b border-zinc-200 px-5 py-5">
          <div className="flex items-baseline justify-between gap-3">
            <h2 id="pay-heading" className="text-sm font-medium text-zinc-600">
              Cần thanh toán
            </h2>
            <p className="text-2xl font-semibold tabular-nums text-zinc-900">{formatVnd(owed)}</p>
          </div>
          {inv.dueDate ? (
            <p className={`mt-1 text-right text-sm ${overdue ? "font-medium text-red-700" : "text-zinc-600"}`}>
              {overdue ? `Đã quá hạn từ ${formatDate(inv.dueDate)}` : `Hạn thanh toán ${formatDate(inv.dueDate)}`}
            </p>
          ) : null}

          {bank ? (
            <div className="mt-5 flex flex-col items-center gap-4">
              {/* eslint-disable-next-line @next/next/no-img-element -- external, generated per amount; next/image would proxy and cache it */}
              <img
                src={vietQrImageUrl({ ...bank, amount: owed, paymentRef: inv.paymentRef })}
                alt={`Mã VietQR chuyển ${formatVnd(owed)} tới ${bank.bankName} ${bank.accountNumber}`}
                width={280}
                height={280}
                referrerPolicy="no-referrer"
                className="h-auto w-64 max-w-full rounded-lg border border-zinc-200"
              />
              <p className="text-center text-sm text-zinc-600">
                Mở ứng dụng ngân hàng, chọn quét mã QR. Số tiền và nội dung đã điền sẵn.
              </p>
              <dl className="w-full divide-y divide-zinc-100 rounded-lg border border-zinc-200 text-sm">
                {[
                  { label: "Ngân hàng", value: bank.bankName },
                  { label: "Số tài khoản", value: bank.accountNumber, copy: true },
                  { label: "Chủ tài khoản", value: bank.accountName },
                  { label: "Số tiền", value: formatNumber(owed), copy: true, copyText: String(owed) },
                  { label: "Nội dung", value: inv.paymentRef, copy: true, mono: true },
                ].map((r) => (
                  <div key={r.label} className="flex items-center justify-between gap-3 px-3 py-2">
                    <dt className="text-zinc-500">{r.label}</dt>
                    <dd className="flex items-center gap-2 text-right font-medium text-zinc-900">
                      <span className={r.mono ? "font-mono" : "tabular-nums"}>{r.value}</span>
                      {r.copy ? (
                        <CopyButton
                          text={r.copyText ?? r.value}
                          copiedText="✓"
                          className="rounded-md px-2 py-1 text-xs font-medium text-emerald-700 hover:bg-emerald-50"
                        >
                          Chép<span className="sr-only"> {r.label.toLowerCase()}</span>
                        </CopyButton>
                      ) : null}
                    </dd>
                  </div>
                ))}
              </dl>
              <p className="text-center text-xs text-zinc-500">
                Chuyển khoản tay thì ghi đúng nội dung <strong className="font-mono">{inv.paymentRef}</strong> để chủ trọ nhận ra khoản tiền.
              </p>
            </div>
          ) : (
            <p className="mt-4 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">
              Liên hệ chủ trọ để biết cách thanh toán.
            </p>
          )}
        </section>
      )}

      <section aria-labelledby="lines-heading" className="px-5 py-5">
        <h2 id="lines-heading" className="text-sm font-medium text-zinc-600">
          Chi tiết
        </h2>
        <ul className="mt-2 divide-y divide-zinc-100 text-sm">
          {lines.map((l) => (
            <li key={l.id} className="flex justify-between gap-3 py-2">
              <span className="text-zinc-800">
                {l.description}
                {l.quantity !== 1 ? (
                  <span className="block text-xs text-zinc-500">
                    {formatNumber(l.quantity)} × {formatNumber(l.unitPrice)}
                  </span>
                ) : null}
              </span>
              <span className={`shrink-0 tabular-nums ${l.amount < 0 ? "text-emerald-700" : "text-zinc-900"}`}>
                {formatNumber(l.amount)}
              </span>
            </li>
          ))}
        </ul>
        <dl className="mt-2 border-t border-zinc-200 pt-3 text-sm">
          <div className="flex justify-between">
            <dt className="font-medium text-zinc-900">Tổng cộng</dt>
            <dd className="font-semibold tabular-nums text-zinc-900">{formatVnd(inv.total)}</dd>
          </div>
          {inv.paidAmount > 0 && inv.status !== "void" ? (
            <div className="mt-1 flex justify-between text-zinc-600">
              <dt>Đã thanh toán</dt>
              <dd className="tabular-nums">{formatVnd(inv.paidAmount)}</dd>
            </div>
          ) : null}
        </dl>
      </section>
    </article>
  );
}
