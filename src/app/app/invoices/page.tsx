import { Gauge, Receipt } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { issueAllDrafts } from "@/app/actions/billing";
import { ButtonLink, Card, EmptyState, InvoiceBadge, PageHeader, PanelSkeleton } from "@/components/ui";
import { requireWorkspace } from "@/lib/auth/dal";
import { parsePeriodParam, periodLabel, periodOf, periodParam } from "@/lib/billing/period";
import { autoInvoiceStatus, debtSummary, listInvoices } from "@/lib/billing/queries";
import { formatVnd } from "@/lib/money";
import { formatDate } from "@/lib/renters/normalize";
import { formatDateTime, todayInVietnam } from "@/lib/time";
import { PeriodPicker } from "../period-picker";
import { ActionButton, GenerateInvoicesForm } from "./invoice-tools";

export const metadata: Metadata = { title: "Hóa đơn · Stayly" };

export default function InvoicesPage({ searchParams }: PageProps<"/app/invoices">) {
  return (
    <Suspense
      fallback={
        <>
          <PageHeader title="Hóa đơn" />
          <PanelSkeleton rows={6} />
        </>
      }
    >
      <Invoices searchParams={searchParams} />
    </Suspense>
  );
}

async function Invoices({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { workspace } = await requireWorkspace();
  const sp = await searchParams;
  const today = todayInVietnam();
  const view = sp.view === "debt" ? "debt" : "period";
  const period = parsePeriodParam(sp.period) ?? periodOf(today);
  const canEdit = workspace.role !== "staff";
  const [list, debt, auto] = await Promise.all([listInvoices(view, period), debtSummary(), autoInvoiceStatus(period)]);

  const tabs = [
    { key: "period", label: `Theo kỳ`, href: `/app/invoices?period=${periodParam(period)}` },
    { key: "debt", label: `Công nợ${debt.count ? ` (${debt.count})` : ""}`, href: "/app/invoices?view=debt" },
  ];

  const live = list.filter((i) => i.status !== "void" && i.status !== "draft");
  const drafts = list.filter((i) => i.status === "draft" && i.total > 0);
  const totals = {
    billed: live.reduce((s, i) => s + i.total, 0),
    paid: live.reduce((s, i) => s + i.paidAmount, 0),
  };

  return (
    <>
      <PageHeader
        title="Hóa đơn"
        description={
          debt.owed > 0 ? (
            <>
              Tổng công nợ tất cả các kỳ: <strong className="font-semibold text-[#9C3F1E]">{formatVnd(debt.owed)}</strong>
            </>
          ) : (
            "Lập, phát hành và theo dõi thanh toán hóa đơn hằng tháng."
          )
        }
        actions={
          <ButtonLink href={`/app/readings?period=${periodParam(period)}`} variant="secondary">
            <Gauge className="size-4 text-[#3B74E8]" strokeWidth={1.75} aria-hidden="true" />
            <span>Chốt số điện nước</span>
          </ButtonLink>
        }
      />

      <nav aria-label="Xem hóa đơn" className="mb-5 inline-flex rounded-xl bg-[#EDE8F8] p-1 text-sm">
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

      {view === "period" ? (
        <>
          <PeriodPicker basePath="/app/invoices" period={period} />
          <dl className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              { label: "Phải thu", value: formatVnd(totals.billed), surface: "border-[#8DB9FD]/90 bg-gradient-to-br from-[#DFECFF] via-[#F2F7FF] to-white", valueTone: "text-[#1E1B3A]" },
              { label: "Đã thu", value: formatVnd(totals.paid), surface: "border-[#D4CAEE] bg-gradient-to-br from-[#EDE8F8] via-[#F6F3FC] to-white", valueTone: "text-emerald-700" },
              {
                label: "Còn nợ",
                value: formatVnd(totals.billed - totals.paid),
                surface: "border-[#F5B69E] bg-gradient-to-br from-[#FDE6DC] via-[#FFF4EE] to-white",
                valueTone: totals.billed - totals.paid > 0 ? "text-[#9C3F1E]" : "text-[#1E1B3A]",
              },
              { label: "Nháp chưa phát hành", value: drafts.length, surface: "border-[#C3D8FD] bg-gradient-to-br from-[#E7F0FF] via-[#F2EEFB] to-white", valueTone: "text-[#2B244D]" },
            ].map((c) => (
              <div key={c.label} className={`rounded-2xl border p-4 ${c.surface}`}>
                <dt className="text-xs font-semibold text-[#5E587A]">{c.label}</dt>
                <dd className={`mt-1.5 text-xl font-semibold tabular-nums ${c.valueTone}`}>{c.value}</dd>
              </div>
            ))}
          </dl>
          {canEdit ? (
            <Card className="mb-5 flex flex-col gap-4 p-5 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex-1">
                <GenerateInvoicesForm period={period} />
                <p className="mt-2 text-xs leading-relaxed text-[#6C668A]">
                  Tính tiền phòng kỳ {periodLabel(period)} (tháng đầu, tháng cuối tính theo ngày), dịch vụ và điện nước đã chốt.
                  Hóa đơn tạo ra ở dạng nháp.
                </p>
                <AutoInvoiceNote mode={auto.mode} last={auto.last} isOwner={workspace.role === "owner"} />
              </div>
              {drafts.length ? (
                <ActionButton action={issueAllDrafts.bind(null, period)} pendingText="Đang phát hành…" variant="secondary">
                  Phát hành {drafts.length} hóa đơn nháp
                </ActionButton>
              ) : null}
            </Card>
          ) : null}
        </>
      ) : null}

      {list.length === 0 ? (
        <EmptyState
          icon={<Receipt className="size-5" strokeWidth={1.75} />}
          title={view === "debt" ? "Không còn hóa đơn nào chưa thu" : `Kỳ ${periodLabel(period)} chưa có hóa đơn`}
          description={
            view === "debt"
              ? "Tất cả hóa đơn đã phát hành đều đã được thanh toán đủ."
              : "Hãy chốt chỉ số điện nước rồi bấm Tạo hóa đơn để tính tiền tự động cho các phòng đang thuê."
          }
        />
      ) : (
        <>
          {/* Mobile Card List (< 768px) */}
          <ul className="flex flex-col gap-2.5 md:hidden">
            {list.map((i) => {
              const owed = i.status === "void" || i.status === "draft" ? 0 : i.total - i.paidAmount;
              const overdue = owed > 0 && i.dueDate !== null && i.dueDate < today;
              return (
                <li key={i.id}>
                  <Link
                    href={`/app/invoices/${i.id}`}
                    className="block rounded-2xl border border-[#E4DDF5] bg-white p-4 transition-colors active:bg-[#FAF8FE]"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#1E1B3A]">
                          Phòng {i.roomCode} <span className="font-normal text-[#6C668A]">· {i.propertyName}</span>
                        </p>
                        <p className="mt-0.5 text-xs text-[#6C668A]">
                          {i.renterName ?? "Chưa có tên"} · <span className="font-mono">{i.code}</span>
                        </p>
                      </div>
                      <InvoiceBadge status={i.status} />
                    </div>
                    <div className="mt-3 flex items-baseline justify-between border-t border-[#F0ECFA] pt-2.5 text-xs">
                      <span className={overdue ? "font-medium text-red-700" : "text-[#6C668A]"}>
                        {view === "debt" ? `Kỳ ${periodLabel(i.period)}` : ""}
                        {i.dueDate ? `${view === "debt" ? " · " : ""}${overdue ? `Quá hạn ${formatDate(i.dueDate)}` : `Hạn ${formatDate(i.dueDate)}`}` : "Chưa đặt hạn"}
                      </span>
                      <span className="text-right">
                        <span className={`text-sm font-semibold tabular-nums ${i.status === "void" ? "text-[#8A83A8] line-through" : "text-[#1E1B3A]"}`}>
                          {formatVnd(owed > 0 ? owed : i.total)}
                        </span>
                        {owed > 0 && i.paidAmount > 0 ? (
                          <span className="block text-[11px] tabular-nums text-[#6C668A]">Tổng {formatVnd(i.total)}</span>
                        ) : null}
                      </span>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>

          {/* Desktop Table (md+) */}
          <Card className="hidden overflow-x-auto md:block">
            <table className="w-full text-sm">
              <thead className="border-b border-[#EDE8F8] bg-[#FAF8FE] text-left text-xs text-[#6C668A]">
                <tr>
                  <th scope="col" className="px-5 py-3 font-medium">Hóa đơn</th>
                  <th scope="col" className="px-3 py-3 font-medium">Phòng</th>
                  <th scope="col" className="px-3 py-3 font-medium">Người thuê</th>
                  {view === "debt" ? <th scope="col" className="px-3 py-3 font-medium">Hạn trả</th> : null}
                  <th scope="col" className="px-3 py-3 text-right font-medium">Tổng</th>
                  <th scope="col" className="px-3 py-3 text-right font-medium">Còn nợ</th>
                  <th scope="col" className="px-5 py-3 font-medium">Trạng thái</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0ECFA]">
                {list.map((i) => {
                  const owed = i.status === "void" || i.status === "draft" ? 0 : i.total - i.paidAmount;
                  const overdue = owed > 0 && i.dueDate !== null && i.dueDate < today;
                  return (
                    <tr key={i.id} className="transition-colors hover:bg-[#FAF8FE]">
                      <td className="px-5 py-3.5">
                        <Link href={`/app/invoices/${i.id}`} className="font-mono text-xs font-semibold text-[#3B74E8] hover:text-[#2B244D] hover:underline">
                          {i.code}
                        </Link>
                        {view === "debt" ? <span className="block text-xs text-[#6C668A]">Kỳ {periodLabel(i.period)}</span> : null}
                      </td>
                      <td className="px-3 py-3.5 font-medium text-[#1E1B3A]">
                        {i.roomCode}
                        <span className="block text-xs font-normal text-[#6C668A]">{i.propertyName}</span>
                      </td>
                      <td className="px-3 py-3.5 text-[#1E1B3A]">
                        {i.renterName ?? "—"}
                        {i.renterPhone ? <span className="block text-xs text-[#6C668A]">{i.renterPhone}</span> : null}
                      </td>
                      {view === "debt" ? (
                        <td className={`px-3 py-3.5 tabular-nums ${overdue ? "font-medium text-red-700" : "text-[#5E587A]"}`}>
                          {i.dueDate ? formatDate(i.dueDate) : "—"}
                          {overdue ? <span className="block text-xs">quá hạn</span> : null}
                        </td>
                      ) : null}
                      <td className={`px-3 py-3.5 text-right tabular-nums ${i.status === "void" ? "text-[#8A83A8] line-through" : "text-[#1E1B3A]"}`}>
                        {formatVnd(i.total)}
                      </td>
                      <td className={`px-3 py-3.5 text-right tabular-nums ${owed > 0 ? "font-semibold text-[#9C3F1E]" : "text-[#8A83A8]"}`}>
                        {owed > 0 ? formatVnd(owed) : "—"}
                      </td>
                      <td className="px-5 py-3.5">
                        <InvoiceBadge status={i.status} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </Card>
        </>
      )}
    </>
  );
}

function AutoInvoiceNote({
  mode,
  last,
  isOwner,
}: {
  mode: "off" | "draft" | "issue";
  last: { at: Date; data: { created: number; issued: number } } | null;
  isOwner: boolean;
}) {
  const settings = isOwner ? (
    <Link href="/app/settings" className="font-medium text-[#3B74E8] underline underline-offset-2 hover:text-[#2B244D]">
      {mode === "off" ? "Bật trong Cài đặt" : "Đổi trong Cài đặt"}
    </Link>
  ) : null;
  if (mode === "off") {
    return <p className="mt-2 text-xs text-[#6C668A]">Tự tạo hóa đơn hằng tháng đang tắt. {settings}</p>;
  }
  return (
    <p className="mt-2 text-xs font-medium text-[#2557B7]">
      Tự tạo hóa đơn đang bật ({mode === "issue" ? "tạo và phát hành luôn" : "tạo nháp"}): mỗi sáng từ ngày chốt số của từng nhà.
      {last
        ? ` Lần gần nhất ${formatDateTime(last.at)}: tạo ${last.data.created} hóa đơn${last.data.issued ? `, phát hành ${last.data.issued}` : ""}.`
        : ""}{" "}
      {settings}
    </p>
  );
}
