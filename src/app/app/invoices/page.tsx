import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { issueAllDrafts } from "@/app/actions/billing";
import { Card, InvoiceBadge, PageHeader, PanelSkeleton } from "@/components/ui";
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
  // Empty drafts are skipped when issuing, so they are not counted on the button.
  const drafts = list.filter((i) => i.status === "draft" && i.total > 0);
  const totals = {
    billed: live.reduce((s, i) => s + i.total, 0),
    paid: live.reduce((s, i) => s + i.paidAmount, 0),
  };

  return (
    <>
      <PageHeader
        title="Hóa đơn"
        description={debt.owed > 0 ? <>Đang nợ tất cả các kỳ: <strong className="text-zinc-900">{formatVnd(debt.owed)}</strong></> : null}
        actions={
          <Link
            href={`/app/readings?period=${periodParam(period)}`}
            className="inline-flex h-10 items-center rounded-lg border border-zinc-300 bg-white px-4 text-sm font-medium text-zinc-800 hover:bg-zinc-50"
          >
            Chốt số điện nước
          </Link>
        }
      />

      <nav aria-label="Xem hóa đơn" className="mb-4 inline-flex rounded-lg bg-zinc-100 p-1 text-sm">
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

      {view === "period" ? (
        <>
          <PeriodPicker basePath="/app/invoices" period={period} />
          <dl className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              { label: "Phải thu", value: formatVnd(totals.billed) },
              { label: "Đã thu", value: formatVnd(totals.paid) },
              { label: "Còn nợ", value: formatVnd(totals.billed - totals.paid) },
              { label: "Nháp chưa phát hành", value: drafts.length },
            ].map((c) => (
              <div key={c.label} className="rounded-xl border border-zinc-200 bg-white p-4">
                <dt className="text-sm text-zinc-500">{c.label}</dt>
                <dd className="mt-1 text-xl font-semibold tabular-nums text-zinc-900">{c.value}</dd>
              </div>
            ))}
          </dl>
          {canEdit ? (
            <Card className="mb-5 flex flex-col gap-4 p-5 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex-1">
                <GenerateInvoicesForm period={period} />
                <p className="mt-2 text-sm text-zinc-500">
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
        <Card className="p-8 text-center text-zinc-600">
          {view === "debt" ? "Không còn hóa đơn nào chưa thu." : `Kỳ ${periodLabel(period)} chưa có hóa đơn.`}
        </Card>
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-zinc-50 text-left text-zinc-500">
              <tr>
                <th scope="col" className="px-5 py-2.5 font-medium">Hóa đơn</th>
                <th scope="col" className="px-3 py-2.5 font-medium">Phòng</th>
                <th scope="col" className="px-3 py-2.5 font-medium">Người thuê</th>
                {view === "debt" ? <th scope="col" className="px-3 py-2.5 font-medium">Hạn trả</th> : null}
                <th scope="col" className="px-3 py-2.5 text-right font-medium">Tổng</th>
                <th scope="col" className="px-3 py-2.5 text-right font-medium">Còn nợ</th>
                <th scope="col" className="px-5 py-2.5 font-medium">Trạng thái</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {list.map((i) => {
                const owed = i.status === "void" || i.status === "draft" ? 0 : i.total - i.paidAmount;
                const overdue = owed > 0 && i.dueDate !== null && i.dueDate < today;
                return (
                  <tr key={i.id} className="hover:bg-zinc-50">
                    <td className="px-5 py-3">
                      <Link href={`/app/invoices/${i.id}`} className="font-medium text-emerald-700 hover:underline">
                        {i.code}
                      </Link>
                      {view === "debt" ? <span className="block text-xs text-zinc-500">Kỳ {periodLabel(i.period)}</span> : null}
                    </td>
                    <td className="px-3 py-3 text-zinc-900">
                      {i.roomCode}
                      <span className="block text-xs text-zinc-500">{i.propertyName}</span>
                    </td>
                    <td className="px-3 py-3 text-zinc-900">
                      {i.renterName ?? "—"}
                      {i.renterPhone ? <span className="block text-xs text-zinc-500">{i.renterPhone}</span> : null}
                    </td>
                    {view === "debt" ? (
                      <td className={`px-3 py-3 tabular-nums ${overdue ? "font-medium text-red-700" : "text-zinc-600"}`}>
                        {i.dueDate ? formatDate(i.dueDate) : "—"}
                        {overdue ? <span className="block text-xs">quá hạn</span> : null}
                      </td>
                    ) : null}
                    <td className={`px-3 py-3 text-right tabular-nums ${i.status === "void" ? "text-zinc-400 line-through" : "text-zinc-900"}`}>
                      {formatVnd(i.total)}
                    </td>
                    <td className={`px-3 py-3 text-right tabular-nums ${owed > 0 ? "font-medium text-zinc-900" : "text-zinc-400"}`}>
                      {owed > 0 ? formatVnd(owed) : "—"}
                    </td>
                    <td className="px-5 py-3">
                      <InvoiceBadge status={i.status} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Card>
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
    <Link href="/app/settings" className="font-medium text-zinc-900 underline underline-offset-2">
      {mode === "off" ? "Bật trong Cài đặt" : "Đổi trong Cài đặt"}
    </Link>
  ) : null;
  if (mode === "off") {
    return <p className="mt-2 text-sm text-zinc-500">Tự tạo hóa đơn hằng tháng đang tắt. {settings}</p>;
  }
  return (
    <p className="mt-2 text-sm text-emerald-800">
      Tự tạo hóa đơn đang bật ({mode === "issue" ? "tạo và phát hành luôn" : "tạo nháp"}): mỗi sáng từ ngày chốt số của từng nhà.
      {last
        ? ` Lần gần nhất ${formatDateTime(last.at)}: tạo ${last.data.created} hóa đơn${last.data.issued ? `, phát hành ${last.data.issued}` : ""}.`
        : ""}{" "}
      {settings}
    </p>
  );
}
