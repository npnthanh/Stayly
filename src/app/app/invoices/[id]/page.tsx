import { Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { deleteDraft, deletePayment, issueInvoice, recalculateInvoice, removeInvoiceLine } from "@/app/actions/billing";
import { FormModalButton, InlineActionButton } from "@/components/modal";
import { Card, CardHeader, InvoiceBadge, PageHeader, PanelSkeleton } from "@/components/ui";
import { requireWorkspace } from "@/lib/auth/dal";
import { PAYMENT_METHOD } from "@/lib/billing/labels";
import { periodLabel } from "@/lib/billing/period";
import { reminderMessage } from "@/lib/billing/message";
import { getInvoice, hasBankAccount } from "@/lib/billing/queries";
import { CopyButton } from "@/components/copy-button";
import { env } from "@/env";
import { formatNumber, formatVnd } from "@/lib/money";
import { formatDate } from "@/lib/renters/normalize";
import { todayInVietnam } from "@/lib/time";
import { ActionButton } from "../invoice-tools";
import { AddLineForm, PaymentForm, PrintButton, VoidForm } from "./invoice-forms";

export const metadata: Metadata = { title: "Hóa đơn · Stayly" };

export default function InvoicePage({ params }: PageProps<"/app/invoices/[id]">) {
  return (
    <Suspense fallback={<PanelSkeleton rows={6} />}>
      <InvoiceDetail params={params} />
    </Suspense>
  );
}

const vnDate = new Intl.DateTimeFormat("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", day: "2-digit", month: "2-digit", year: "numeric" });

async function InvoiceDetail({ params }: { params: Promise<{ id: string }> }) {
  const { workspace } = await requireWorkspace();
  const [data, bankReady] = await Promise.all([getInvoice((await params).id), hasBankAccount()]);
  const { invoice: inv, lines } = data;
  const canEdit = workspace.role !== "staff";
  const today = todayInVietnam();
  const owed = inv.status === "void" || inv.status === "draft" ? 0 : inv.total - inv.paidAmount;
  const overdue = owed > 0 && inv.dueDate !== null && inv.dueDate < today;
  const isDraft = inv.status === "draft";
  const canVoid =
    canEdit &&
    (inv.status === "issued" || inv.status === "partially_paid" || inv.status === "paid") &&
    inv.paidAmount === 0;

  return (
    <>
      <div className="print:hidden">
        <PageHeader
          title={
            <span className="flex items-center gap-3">
              {inv.code} <InvoiceBadge status={inv.status} />
            </span>
          }
          description={`Kỳ ${periodLabel(inv.period)} · phòng ${data.roomCode}, ${data.propertyName}`}
          back={{ href: `/app/invoices?period=${inv.period.slice(0, 7)}`, label: "Hóa đơn" }}
          actions={
            <>
              {canEdit && owed > 0 ? (
                <FormModalButton
                  variant="primary"
                  title={`Ghi nhận thu tiền · ${inv.code}`}
                  description={`Phòng ${data.roomCode} · còn nợ ${formatVnd(owed)}`}
                  trigger="Ghi nhận thu tiền"
                >
                  <PaymentForm invoiceId={inv.id} owed={owed} today={today} />
                </FormModalButton>
              ) : null}
              <PrintButton />
              {canVoid ? (
                <FormModalButton
                  variant="danger"
                  title={`Hủy hóa đơn ${inv.code}`}
                  description="Sau khi hủy, bạn có thể tạo lại hóa đơn khác cho kỳ này."
                  trigger="Hủy hóa đơn"
                >
                  <VoidForm invoiceId={inv.id} />
                </FormModalButton>
              ) : null}
            </>
          }
        />
      </div>

      {isDraft && canEdit ? (
        <Card className="mb-6 flex flex-col gap-3 border-amber-200 bg-amber-50/40 p-5 print:hidden">
          <p className="text-sm text-zinc-700">
            Hóa đơn nháp: người thuê chưa thấy. Kiểm tra các khoản rồi phát hành. Sửa giá, hợp đồng hoặc chỉ số thì bấm “Tính lại”.
          </p>
          <div className="flex flex-wrap items-start gap-2.5">
            <ActionButton action={issueInvoice.bind(null, inv.id)} pendingText="Đang phát hành…" variant="primary">
              Phát hành
            </ActionButton>
            <ActionButton action={recalculateInvoice.bind(null, inv.id)} pendingText="Đang tính…">
              Tính lại
            </ActionButton>
            <FormModalButton
              variant="secondary"
              title="Giảm trừ hoặc thu thêm"
              description="Khoản thêm tay được giữ lại khi bấm “Tính lại”."
              trigger={
                <>
                  <Plus className="size-4" strokeWidth={2} aria-hidden="true" />
                  <span>Giảm trừ / thu thêm</span>
                </>
              }
            >
              <AddLineForm invoiceId={inv.id} />
            </FormModalButton>
            <ActionButton
              action={deleteDraft.bind(null, inv.id)}
              pendingText="Đang xóa…"
              variant="danger"
              confirm="Xóa hóa đơn nháp này?"
            >
              Xóa nháp
            </ActionButton>
          </div>
        </Card>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-3 print:block">
        <Card className="lg:col-span-2 print:border-0 print:shadow-none">
          <div className="flex flex-wrap justify-between gap-4 border-b border-zinc-200 px-5 py-4">
            <div>
              <h2 className="text-lg font-semibold text-zinc-900">
                Hóa đơn tiền phòng kỳ {periodLabel(inv.period)}
              </h2>
              <p className="text-sm text-zinc-600">
                {data.propertyName}
                {data.propertyAddress ? ` · ${data.propertyAddress}` : ""}
              </p>
              <p className="text-sm text-zinc-600">
                Phòng {data.roomCode} · {data.renterName ?? "—"}
                {data.renterPhone ? ` · ${data.renterPhone}` : ""}
              </p>
            </div>
            <div className="text-right text-sm text-zinc-600">
              <p className="font-medium text-zinc-900">{inv.code}</p>
              {inv.issueDate ? <p>Ngày lập: {formatDate(inv.issueDate)}</p> : null}
              {inv.dueDate ? (
                <p className={overdue ? "font-medium text-red-700" : undefined}>
                  Hạn trả: {formatDate(inv.dueDate)}
                  {overdue ? " (quá hạn)" : ""}
                </p>
              ) : null}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-zinc-500">
                <tr className="border-b border-zinc-100">
                  <th scope="col" className="px-5 py-2.5 font-medium">Khoản</th>
                  <th scope="col" className="px-3 py-2.5 text-right font-medium">SL</th>
                  <th scope="col" className="px-3 py-2.5 text-right font-medium">Đơn giá</th>
                  <th scope="col" className="px-5 py-2.5 text-right font-medium">Thành tiền</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {lines.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-5 py-6 text-center text-zinc-500">
                      Chưa có khoản nào.{isDraft ? " Bấm “Tính lại” để tính theo hợp đồng." : ""}
                    </td>
                  </tr>
                ) : null}
                {lines.map((l) => {
                  const manual = (l.meta as { manual?: boolean } | null)?.manual === true;
                  const tiers = (l.meta as { tiers?: { units: number; price: number; amount: number }[] } | null)?.tiers;
                  return (
                    <tr key={l.id} className="align-top">
                      <td className="px-5 py-3 text-zinc-900">
                        {l.description}
                        {tiers?.length ? (
                          <ul className="mt-1 text-xs text-zinc-500">
                            {tiers.map((t, i) => (
                              <li key={i}>
                                Bậc {i + 1}: {formatNumber(t.units)} × {formatNumber(t.price)} = {formatNumber(t.amount)}
                              </li>
                            ))}
                          </ul>
                        ) : null}
                        {manual && isDraft && canEdit ? (
                          <div className="mt-1.5 print:hidden">
                            <InlineActionButton
                              action={removeInvoiceLine.bind(null, inv.id, l.id)}
                              pendingText="Đang bỏ…"
                              confirm="Bỏ khoản này khỏi hóa đơn?"
                            >
                              Bỏ khoản này
                            </InlineActionButton>
                          </div>
                        ) : null}
                      </td>
                      <td className="px-3 py-3 text-right tabular-nums text-zinc-600">{formatNumber(l.quantity)}</td>
                      <td className="px-3 py-3 text-right tabular-nums text-zinc-600">{formatNumber(l.unitPrice)}</td>
                      <td className={`px-5 py-3 text-right tabular-nums ${l.amount < 0 ? "text-emerald-700" : "text-zinc-900"}`}>
                        {formatNumber(l.amount)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot className="border-t border-zinc-200">
                <tr>
                  <th scope="row" colSpan={3} className="px-5 py-3 text-right font-semibold text-zinc-900">
                    Tổng cộng
                  </th>
                  <td className="px-5 py-3 text-right text-lg font-semibold tabular-nums text-zinc-900">{formatVnd(inv.total)}</td>
                </tr>
                {inv.paidAmount > 0 ? (
                  <>
                    <tr>
                      <th scope="row" colSpan={3} className="px-5 py-1 text-right font-normal text-zinc-600">
                        Đã thu
                      </th>
                      <td className="px-5 py-1 text-right tabular-nums text-zinc-600">{formatVnd(inv.paidAmount)}</td>
                    </tr>
                    <tr>
                      <th scope="row" colSpan={3} className="px-5 pb-3 pt-1 text-right font-semibold text-zinc-900">
                        Còn lại
                      </th>
                      <td className="px-5 pb-3 pt-1 text-right font-semibold tabular-nums text-zinc-900">{formatVnd(owed)}</td>
                    </tr>
                  </>
                ) : null}
              </tfoot>
            </table>
          </div>
          {!isDraft && inv.status !== "void" ? (
            <p className="border-t border-zinc-100 px-5 py-3 text-sm text-zinc-600">
              Nội dung chuyển khoản: <strong className="font-mono text-zinc-900">{inv.paymentRef}</strong>
            </p>
          ) : null}
          {inv.note ? <p className="whitespace-pre-line border-t border-zinc-100 px-5 py-3 text-sm text-zinc-600">{inv.note}</p> : null}
        </Card>

        <div className="flex flex-col gap-6 print:hidden">
          {owed > 0 ? (
            <ShareCard
              link={`${env.APP_URL}/i/${inv.publicToken}`}
              message={reminderMessage({
                renterName: data.renterName,
                roomCode: data.roomCode,
                period: inv.period,
                total: inv.total,
                owed,
                dueDate: inv.dueDate,
                today,
                link: `${env.APP_URL}/i/${inv.publicToken}`,
              })}
              bankReady={bankReady}
            />
          ) : null}
          {data.otherUnpaid.length ? (
            <Card className="border-amber-200">
              <CardHeader title="Nợ hóa đơn khác" />
              <ul className="divide-y divide-zinc-100 text-sm">
                {data.otherUnpaid.map((o) => (
                  <li key={o.id} className="flex justify-between px-5 py-2.5">
                    <Link href={`/app/invoices/${o.id}`} className="font-medium text-[#3B74E8] hover:text-[#2B244D] hover:underline">
                      Kỳ {periodLabel(o.period)}
                    </Link>
                    <span className="tabular-nums text-zinc-900">{formatVnd(o.owed)}</span>
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}

          <Card>
            <CardHeader
              title="Thanh toán"
              actions={
                canEdit && owed > 0 ? (
                  <FormModalButton
                    variant="sky"
                    size="xs"
                    title={`Ghi nhận thu tiền · ${inv.code}`}
                    description={`Phòng ${data.roomCode} · còn nợ ${formatVnd(owed)}`}
                    trigger={
                      <>
                        <Plus className="size-3.5" strokeWidth={2} aria-hidden="true" />
                        <span>Thu tiền</span>
                      </>
                    }
                  >
                    <PaymentForm invoiceId={inv.id} owed={owed} today={today} />
                  </FormModalButton>
                ) : null
              }
            />
            {data.payments.length === 0 ? (
              <p className="px-5 py-4 text-sm text-zinc-500">Chưa có khoản thu nào.</p>
            ) : (
              <ul className="divide-y divide-zinc-100 text-sm">
                {data.payments.map((p) => (
                  <li key={p.id} className="flex items-start justify-between gap-3 px-5 py-3">
                    <div>
                      <p className="font-medium tabular-nums text-zinc-900">{formatVnd(p.amount)}</p>
                      <p className="text-zinc-500">
                        {PAYMENT_METHOD[p.method]} · {vnDate.format(p.paidAt)}
                      </p>
                      {p.note ? <p className="text-zinc-500">{p.note}</p> : null}
                    </div>
                    {canEdit ? (
                      <InlineActionButton
                        action={deletePayment.bind(null, inv.id, p.id)}
                        pendingText="Đang xử lý…"
                        confirm={
                          p.bank
                            ? "Gỡ khoản chuyển khoản này khỏi hóa đơn và đưa về mục Tiền vào?"
                            : `Xóa khoản thu ${formatVnd(p.amount)}?`
                        }
                      >
                        {p.bank ? "Gỡ khỏi hóa đơn" : "Xóa"}
                        <span className="sr-only"> khoản thu {formatVnd(p.amount)}</span>
                      </InlineActionButton>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
            <p className="border-t border-zinc-100 px-5 py-3 text-sm">
              <Link href={`/app/contracts/${inv.contractId}`} className="font-medium text-[#3B74E8] hover:text-[#2B244D] hover:underline">
                Hợp đồng {data.contractCode}
              </Link>
            </p>
          </Card>
        </div>
      </div>
    </>
  );
}

function ShareCard({ link, message, bankReady }: { link: string; message: string; bankReady: boolean }) {
  return (
    <Card className="border-[#8DB9FD]">
      <CardHeader title="Gửi cho người thuê" />
      <div className="flex flex-col gap-3 p-5 text-sm">
        <p className="whitespace-pre-line rounded-xl border border-[#EDE8F8] bg-[#FAF8FE] p-3.5 text-[#2B244D]">{message}</p>
        <div className="flex flex-wrap gap-2">
          <CopyButton text={message}>Sao chép tin nhắn</CopyButton>
          <CopyButton text={link}>Sao chép link</CopyButton>
          <a
            href={link}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#8DB9FD] bg-[#E5F0FF] px-3.5 text-xs font-medium text-[#1D4FA8] transition-all duration-150 hover:-translate-y-px hover:bg-[#8DB9FD] hover:text-[#1E1B3A] hover:shadow-[0_4px_12px_-6px_rgba(59,116,232,0.5)] active:translate-y-0 active:scale-[0.98]"
          >
            Xem trang người thuê ↗
          </a>
        </div>
        <p className="text-zinc-500">Dán vào Zalo hoặc tin nhắn. Ai có link đều xem được hóa đơn này, nên chỉ gửi cho người thuê.</p>
        {!bankReady ? (
          <p className="rounded-lg bg-amber-50 px-3 py-2 text-amber-900">
            Chưa có tài khoản nhận tiền nên trang chưa có mã QR.{" "}
            <Link href="/app/settings" className="font-medium underline">
              Thêm tài khoản
            </Link>
          </p>
        ) : null}
      </div>
    </Card>
  );
}
