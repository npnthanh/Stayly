import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { setPaymentIgnored } from "@/app/actions/payments";
import { Card, PageHeader, PanelSkeleton } from "@/components/ui";
import { requireWorkspace } from "@/lib/auth/dal";
import { BANK_PAYMENT_STATUS } from "@/lib/billing/labels";
import { formatVnd } from "@/lib/money";
import { countBankPaymentsToReview, listBankPayments, openInvoiceOptions } from "@/lib/payments/queries";
import { formatDateTime } from "@/lib/time";
import { ActionButton } from "../invoices/invoice-tools";
import { AssignForm } from "./assign-form";

export const metadata: Metadata = { title: "Tiền vào · Stayly" };

export default function PaymentsPage({ searchParams }: PageProps<"/app/payments">) {
  return (
    <>
      <PageHeader
        title="Tiền vào"
        description="Các khoản chuyển khoản SePay báo về. Khoản có mã STL… của hóa đơn được gạch nợ tự động; khoản còn lại chờ bạn xử lý ở đây."
      />
      <Suspense fallback={<PanelSkeleton rows={5} />}>
        <Payments searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Payments({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { workspace } = await requireWorkspace();
  const sp = await searchParams;
  const view = sp.view === "all" ? "all" : "review";
  const canEdit = workspace.role !== "staff";
  const [list, toReview, options] = await Promise.all([
    listBankPayments(view),
    countBankPaymentsToReview(),
    canEdit ? openInvoiceOptions() : Promise.resolve([]),
  ]);

  const tabs = [
    { key: "review", label: `Cần xử lý${toReview ? ` (${toReview})` : ""}`, href: "/app/payments" },
    { key: "all", label: "Tất cả", href: "/app/payments?view=all" },
  ];

  return (
    <>
      <nav aria-label="Lọc tiền vào" className="mb-4 inline-flex rounded-lg bg-zinc-100 p-1 text-sm">
        {tabs.map((t) => (
          <Link
            key={t.key}
            href={t.href}
            aria-current={view === t.key ? "page" : undefined}
            className={`rounded-md px-3 py-1.5 font-medium transition ${
              view === t.key ? "bg-white text-zinc-900 shadow-sm" : "text-zinc-600 hover:text-zinc-900"
            }`}
          >
            {t.label}
          </Link>
        ))}
      </nav>

      {list.length === 0 ? (
        <Card className="p-8 text-center text-zinc-600">
          {view === "review" ? (
            <>Không có khoản nào cần xử lý.</>
          ) : (
            <>
              Chưa nhận khoản chuyển khoản nào qua SePay.{" "}
              {workspace.role === "owner" ? (
                <Link href="/app/settings" className="font-medium text-emerald-700 hover:underline">
                  Kết nối SePay trong Cài đặt
                </Link>
              ) : null}
            </>
          )}
        </Card>
      ) : (
        <Card>
          <ul className="divide-y divide-zinc-100">
            {list.map((p) => {
              const left = p.amount - p.allocated;
              const s = BANK_PAYMENT_STATUS[p.status];
              const needsWork = p.status === "unmatched" || p.status === "partially_matched";
              return (
                <li key={p.id} className="flex flex-col gap-3 px-5 py-4 text-sm">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-base font-semibold tabular-nums text-zinc-900">{formatVnd(p.amount)}</p>
                      <p className="text-zinc-500">{formatDateTime(p.paidAt)}</p>
                      <p className="mt-1 break-words text-zinc-800">{p.content || <span className="text-zinc-400">(không có nội dung)</span>}</p>
                      {p.note ? <p className="text-xs text-zinc-500">{p.note}</p> : null}
                    </div>
                    <span className={`inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${s.tone}`}>
                      {p.status === "ignored" && p.allocated > 0 ? "Bỏ qua phần dư" : s.label}
                      {(p.status === "partially_matched" || p.status === "ignored") && p.allocated > 0 ? ` ${formatVnd(left)}` : ""}
                    </span>
                  </div>
                  {p.invoices.length ? (
                    <p className="text-zinc-600">
                      Đã gạch:{" "}
                      {p.invoices.map((a, i) => (
                        <span key={a.invoiceId}>
                          {i ? ", " : ""}
                          <Link href={`/app/invoices/${a.invoiceId}`} className="font-medium text-emerald-700 hover:underline">
                            {a.code}
                          </Link>{" "}
                          ({formatVnd(a.amount)})
                        </span>
                      ))}
                    </p>
                  ) : null}
                  {canEdit && needsWork ? (
                    <div className="flex flex-col gap-3 rounded-lg bg-zinc-50 p-3">
                      <AssignForm paymentId={p.id} options={options} />
                      <div>
                        <ActionButton action={setPaymentIgnored.bind(null, p.id, true)} pendingText="Đang lưu…">
                          {p.status === "unmatched" ? "Không phải tiền phòng, bỏ qua" : `Bỏ qua phần dư ${formatVnd(left)}`}
                        </ActionButton>
                      </div>
                    </div>
                  ) : null}
                  {canEdit && p.status === "ignored" ? (
                    <div>
                      <ActionButton action={setPaymentIgnored.bind(null, p.id, false)} pendingText="Đang lưu…">
                        Xử lý lại
                      </ActionButton>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </Card>
      )}
    </>
  );
}
