import { Wallet } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { setPaymentIgnored } from "@/app/actions/payments";
import { ButtonLink, Card, EmptyState, PageHeader, PanelSkeleton } from "@/components/ui";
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
        description="Các khoản chuyển khoản SePay báo về. Khoản có mã STL… được gạch nợ tự động; khoản còn lại chờ bạn gán tay."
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
      <nav aria-label="Lọc tiền vào" className="mb-5 inline-flex rounded-xl bg-[#EDE8F8] p-1 text-sm">
        {tabs.map((t) => (
          <Link
            key={t.key}
            href={t.href}
            aria-current={view === t.key ? "page" : undefined}
            className={`rounded-lg px-3.5 py-1.5 font-medium transition-colors ${
              view === t.key ? "bg-[#2B244D] text-white" : "text-[#4C466B] hover:text-[#1E1B3A]"
            }`}
          >
            {t.label}
          </Link>
        ))}
      </nav>

      {list.length === 0 ? (
        <EmptyState
          icon={<Wallet className="size-5" strokeWidth={1.75} />}
          title={view === "review" ? "Không có khoản nào cần xử lý" : "Chưa nhận giao dịch nào qua SePay"}
          description={
            view === "review"
              ? "Mọi giao dịch chuyển khoản đều đã khớp hóa đơn hoặc được xử lý xong."
              : "Kết nối tài khoản ngân hàng với SePay trong Cài đặt để tự động nhận biến động số dư và gạch nợ."
          }
          action={
            view === "all" && workspace.role === "owner" ? (
              <ButtonLink href="/app/settings" variant="primary" size="sm">
                Kết nối SePay trong Cài đặt
              </ButtonLink>
            ) : null
          }
        />
      ) : (
        <Card>
          <ul className="divide-y divide-[#F0ECFA]">
            {list.map((p) => {
              const left = p.amount - p.allocated;
              const s = BANK_PAYMENT_STATUS[p.status];
              const needsWork = p.status === "unmatched" || p.status === "partially_matched";
              return (
                <li key={p.id} className="flex flex-col gap-3 px-5 py-4 text-sm">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-base font-semibold tabular-nums text-[#1E1B3A]">{formatVnd(p.amount)}</p>
                      <p className="text-xs text-[#6C668A]">{formatDateTime(p.paidAt)}</p>
                      <p className="mt-1.5 break-words text-sm text-[#2B244D]">
                        {p.content || <span className="text-[#8A83A8]">(không có nội dung)</span>}
                      </p>
                      {p.note ? <p className="mt-0.5 text-xs text-[#6C668A]">{p.note}</p> : null}
                    </div>
                    <span className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${s.tone}`}>
                      {p.status === "ignored" && p.allocated > 0 ? "Bỏ qua phần dư" : s.label}
                      {(p.status === "partially_matched" || p.status === "ignored") && p.allocated > 0 ? ` ${formatVnd(left)}` : ""}
                    </span>
                  </div>
                  {p.invoices.length ? (
                    <p className="text-xs text-[#5E587A]">
                      Đã gạch:{" "}
                      {p.invoices.map((a, i) => (
                        <span key={a.invoiceId}>
                          {i ? ", " : ""}
                          <Link href={`/app/invoices/${a.invoiceId}`} className="font-mono font-semibold text-[#3B74E8] hover:underline">
                            {a.code}
                          </Link>{" "}
                          ({formatVnd(a.amount)})
                        </span>
                      ))}
                    </p>
                  ) : null}
                  {canEdit && needsWork ? (
                    <div className="flex flex-col gap-3 rounded-xl border border-[#EDE8F8] bg-[#FAF8FE] p-3.5">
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
