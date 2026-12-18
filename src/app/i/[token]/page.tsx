import { CheckCircle2, Clock, XCircle } from "lucide-react";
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
import Link from "next/link";

// The token in the URL is the only key to this page: keep it out of search engines
// and out of the Referer sent to other sites (the QR image is served by vietqr.io).
export const metadata: Metadata = {
  title: "Hóa đơn tiền phòng",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function PublicInvoicePage({ params }: PageProps<"/i/[token]">) {
  return (
    <main className="stayly-atmosphere flex min-h-dvh flex-1 justify-center px-3.5 py-6 sm:px-4 sm:py-12 print:bg-white print:p-0">
      <div className="w-full max-w-lg">
        <Suspense fallback={<div className="h-[520px] animate-pulse rounded-2xl bg-[#EDE8F8]" aria-hidden="true" />}>
          <PublicInvoice params={params} />
        </Suspense>
        <p className="mt-6 text-center text-xs text-[#6C668A] print:hidden">
          Hóa đơn gửi qua Stayly ·{" "}
          <Link href="/privacy#nguoi-thue" className="underline hover:text-[#1E1B3A]">
            Chính sách bảo mật
          </Link>
        </p>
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
    <article className="overflow-hidden rounded-2xl border border-[#DDD6F3] bg-white print:border-0">
      <header className="bg-[#2B244D] px-5 py-5 text-white sm:px-6 print:border-b print:border-zinc-300 print:bg-white print:text-black">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#8DB9FD] print:text-zinc-600">{inv.workspaceName}</p>
            <h1 className="mt-1 text-xl font-semibold tracking-tight">Hóa đơn kỳ {periodLabel(inv.period)}</h1>
          </div>
          <span className="shrink-0 rounded-xl bg-white/12 px-3 py-1 text-sm font-semibold text-[#F5B69E] print:border print:border-zinc-300 print:text-black">
            Phòng {inv.roomCode}
          </span>
        </div>
        <p className="mt-2 text-sm text-[#D6D0EB] print:text-zinc-700">
          {inv.propertyName}
          {inv.propertyAddress ? `, ${inv.propertyAddress}` : ""}
        </p>
        {data.renterName ? <p className="mt-0.5 text-sm text-[#D6D0EB] print:text-zinc-700">Người thuê: {data.renterName}</p> : null}
        <p className="mt-2 font-mono text-xs text-[#A8A0C8] print:text-zinc-500">
          {inv.code}
          {inv.issueDate ? ` · lập ngày ${formatDate(inv.issueDate)}` : ""}
        </p>
      </header>

      {inv.status === "void" ? (
        <div role="status" className="flex items-start gap-2.5 bg-red-50 px-5 py-4 text-sm font-medium text-red-800 sm:px-6">
          <XCircle className="mt-0.5 size-4 shrink-0 text-red-600" aria-hidden="true" />
          <span>Hóa đơn này đã được hủy. Vui lòng không thanh toán theo hóa đơn này.</span>
        </div>
      ) : owed <= 0 ? (
        <div role="status" className="flex items-start gap-2.5 bg-emerald-50 px-5 py-4 text-sm font-medium text-emerald-900 sm:px-6">
          <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" aria-hidden="true" />
          <span>Đã thanh toán đủ. Cảm ơn bạn!</span>
        </div>
      ) : (
        <section aria-labelledby="pay-heading" className="border-b border-[#EDE8F8] px-5 py-5 sm:px-6">
          <div className="rounded-xl border border-[#F5D2C4] bg-[#FFF6F2] px-4 py-3.5">
            <div className="flex items-baseline justify-between gap-3">
              <h2 id="pay-heading" className="text-xs font-semibold text-[#7A5447]">
                Cần thanh toán
              </h2>
              <p className="text-2xl font-semibold tabular-nums text-[#1E1B3A]">{formatVnd(owed)}</p>
            </div>
            {inv.dueDate ? (
              <p className={`mt-1 flex items-center justify-end gap-1 text-xs ${overdue ? "font-semibold text-red-700" : "text-[#7A5447]"}`}>
                <Clock className="size-3.5" aria-hidden="true" />
                <span>{overdue ? `Đã quá hạn từ ${formatDate(inv.dueDate)}` : `Hạn thanh toán ${formatDate(inv.dueDate)}`}</span>
              </p>
            ) : null}
          </div>

          {bank ? (
            <div className="mt-5 flex flex-col items-center gap-4">
              <div className="rounded-2xl border border-[#E4DDF5] bg-[#FAF8FE] p-3">
                {/* eslint-disable-next-line @next/next/no-img-element -- external, generated per amount; next/image would proxy and cache it */}
                <img
                  src={vietQrImageUrl({ ...bank, amount: owed, paymentRef: inv.paymentRef })}
                  alt={`Mã VietQR chuyển ${formatVnd(owed)} tới ${bank.bankName} ${bank.accountNumber}`}
                  width={280}
                  height={280}
                  referrerPolicy="no-referrer"
                  className="h-auto w-60 max-w-full rounded-xl bg-white"
                />
              </div>
              <p className="text-center text-xs leading-relaxed text-[#5E587A]">
                Mở ứng dụng ngân hàng và quét mã QR. Số tiền cùng nội dung chuyển khoản đã được điền sẵn.
              </p>
              <dl className="w-full divide-y divide-[#F0ECFA] rounded-xl border border-[#E4DDF5] bg-white text-sm">
                {[
                  { label: "Ngân hàng", value: bank.bankName },
                  { label: "Số tài khoản", value: bank.accountNumber, copy: true },
                  { label: "Chủ tài khoản", value: bank.accountName },
                  { label: "Số tiền", value: formatNumber(owed), copy: true, copyText: String(owed) },
                  { label: "Nội dung", value: inv.paymentRef, copy: true, mono: true },
                ].map((r) => (
                  <div key={r.label} className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                    <dt className="text-xs text-[#6C668A]">{r.label}</dt>
                    <dd className="flex items-center gap-2 text-right font-medium text-[#1E1B3A]">
                      <span className={r.mono ? "font-mono text-xs font-semibold text-[#2B244D]" : "tabular-nums"}>{r.value}</span>
                      {r.copy ? (
                        <CopyButton
                          text={r.copyText ?? r.value}
                          copiedText="Đã chép"
                          className="rounded-lg bg-[#EDE8F8] px-2.5 py-1 text-xs font-medium text-[#2B244D] transition-colors hover:bg-[#8DB9FD]/35 print:hidden"
                        >
                          Chép<span className="sr-only"> {r.label.toLowerCase()}</span>
                        </CopyButton>
                      ) : null}
                    </dd>
                  </div>
                ))}
              </dl>
              <p className="text-center text-xs text-[#6C668A]">
                Chuyển khoản tay vui lòng ghi đúng nội dung <strong className="font-mono text-[#1E1B3A]">{inv.paymentRef}</strong>.
              </p>
            </div>
          ) : (
            <p className="mt-4 rounded-xl border border-[#F5D2C4] bg-[#FFF6F2] px-3.5 py-2.5 text-sm text-[#9C3F1E]">
              Liên hệ chủ trọ để biết thông tin chuyển khoản.
            </p>
          )}
        </section>
      )}

      <section aria-labelledby="lines-heading" className="px-5 py-5 sm:px-6">
        <h2 id="lines-heading" className="text-xs font-semibold text-[#6C668A]">
          Chi tiết các khoản
        </h2>
        <ul className="mt-2.5 divide-y divide-[#F0ECFA] text-sm">
          {lines.map((l) => (
            <li key={l.id} className="flex justify-between gap-3 py-2.5">
              <span className="text-[#1E1B3A]">
                {l.description}
                {l.quantity !== 1 ? (
                  <span className="block text-xs text-[#6C668A]">
                    {formatNumber(l.quantity)} × {formatNumber(l.unitPrice)}
                  </span>
                ) : null}
              </span>
              <span className={`shrink-0 font-medium tabular-nums ${l.amount < 0 ? "text-emerald-700" : "text-[#1E1B3A]"}`}>
                {formatNumber(l.amount)}
              </span>
            </li>
          ))}
        </ul>
        <dl className="mt-3 rounded-xl bg-[#FAF8FE] px-4 py-3 text-sm">
          <div className="flex justify-between">
            <dt className="font-semibold text-[#1E1B3A]">Tổng cộng</dt>
            <dd className="font-semibold tabular-nums text-[#1E1B3A]">{formatVnd(inv.total)}</dd>
          </div>
          {inv.paidAmount > 0 && inv.status !== "void" ? (
            <div className="mt-1.5 flex justify-between text-xs text-[#5E587A]">
              <dt>Đã thanh toán</dt>
              <dd className="font-medium tabular-nums text-emerald-700">{formatVnd(inv.paidAmount)}</dd>
            </div>
          ) : null}
        </dl>
      </section>
    </article>
  );
}
