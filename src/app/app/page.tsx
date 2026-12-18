import { and, asc, count, eq, inArray, isNull, sql } from "drizzle-orm";
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  CircleDollarSign,
  DoorOpen,
  FilePlus2,
  Gauge,
  Plus,
  Receipt,
  Settings2,
  Wallet,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { createContract } from "@/app/actions/contracts";
import { createProperty } from "@/app/actions/properties";
import { FormModalButton } from "@/components/modal";
import { ButtonLink, Card, CardHeader, EmptyState, InvoiceBadge } from "@/components/ui";
import { contracts, invoices, payments, properties, rooms } from "@/db/schema";
import { requireWorkspace, tenantQuery } from "@/lib/auth/dal";
import { periodLabel, periodOf, periodParam } from "@/lib/billing/period";
import { activeServices, availableRooms, renterOptions } from "@/lib/contracts/queries";
import { formatVnd } from "@/lib/money";
import { ROOM_STATUS, type RoomStatus } from "@/lib/properties/labels";
import { formatDate } from "@/lib/renters/normalize";
import { canStoreIdNumbers } from "@/lib/renters/pii";
import { todayInVietnam } from "@/lib/time";
import { ContractForm } from "./contracts/contract-form";
import { PropertyForm } from "./properties/property-form";

export const metadata: Metadata = { title: "Tổng quan · Stayly" };

export default function DashboardPage() {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <DashboardContent />
    </Suspense>
  );
}

const ROOM_DOT: Record<RoomStatus, string> = {
  occupied: "bg-[#3B74E8]",
  vacant: "bg-emerald-500",
  reserved: "bg-[#D97706]",
  maintenance: "bg-[#8A83A8]",
};

const ROOM_TILE: Record<RoomStatus, string> = {
  occupied: "border-[#8DB9FD] bg-[#DCEBFF] hover:border-[#3B74E8]",
  vacant: "border-[#DDD6F3] bg-[#F3EFFB] hover:border-[#8DB9FD] hover:bg-[#EEF5FF]",
  reserved: "border-[#F5B69E] bg-[#FDE8DF] hover:border-[#E0896A]",
  maintenance: "border-[#D6D3E2] bg-[#F4F3F8] hover:border-[#B5B0C7]",
};

async function DashboardContent() {
  const { workspace } = await requireWorkspace();
  const today = todayInVietnam();
  const currentPeriod = periodOf(today);
  const pParam = periodParam(currentPeriod);

  const data = await tenantQuery(async (tx) => {
    const [
      [propCount],
      roomRows,
      [contractCount],
      [debtRow],
      [overdueRow],
      [periodRow],
      [unmatchedRow],
      pendingInvoices,
    ] = await Promise.all([
      tx.select({ n: count() }).from(properties).where(isNull(properties.archivedAt)),
      tx
        .select({
          id: rooms.id,
          code: rooms.code,
          status: rooms.status,
          propertyId: rooms.propertyId,
          propertyName: properties.name,
        })
        .from(rooms)
        .innerJoin(properties, eq(properties.id, rooms.propertyId))
        .where(isNull(properties.archivedAt))
        .orderBy(asc(properties.name), asc(rooms.code))
        .limit(36),
      tx.select({ n: count() }).from(contracts).where(eq(contracts.status, "active")),
      tx
        .select({
          n: count(),
          owed: sql<number>`coalesce(sum(${invoices.total} - ${invoices.paidAmount}), 0)`.mapWith(Number),
        })
        .from(invoices)
        .where(inArray(invoices.status, ["issued", "partially_paid"])),
      tx
        .select({ n: count() })
        .from(invoices)
        .where(and(inArray(invoices.status, ["issued", "partially_paid"]), sql`${invoices.dueDate} < ${today}`)),
      tx
        .select({
          billed: sql<number>`coalesce(sum(${invoices.total}), 0)`.mapWith(Number),
          paid: sql<number>`coalesce(sum(${invoices.paidAmount}), 0)`.mapWith(Number),
          drafts: sql<number>`count(*) filter (where ${invoices.status} = 'draft')`.mapWith(Number),
        })
        .from(invoices)
        .where(and(eq(invoices.period, currentPeriod), sql`${invoices.status} <> 'void'`)),
      tx
        .select({
          n: count(),
          amount: sql<number>`coalesce(sum(${payments.amount}), 0)`.mapWith(Number),
        })
        .from(payments)
        .where(inArray(payments.status, ["unmatched", "partially_matched"])),
      tx
        .select({
          id: invoices.id,
          code: invoices.code,
          period: invoices.period,
          dueDate: invoices.dueDate,
          total: invoices.total,
          paidAmount: invoices.paidAmount,
          status: invoices.status,
          roomCode: rooms.code,
          propertyName: properties.name,
        })
        .from(invoices)
        .innerJoin(rooms, eq(rooms.id, invoices.roomId))
        .innerJoin(properties, eq(properties.id, rooms.propertyId))
        .where(inArray(invoices.status, ["issued", "partially_paid"]))
        .orderBy(asc(invoices.dueDate), asc(rooms.code))
        .limit(6),
    ]);

    const statusCounts: Record<RoomStatus, number> = {
      occupied: 0,
      vacant: 0,
      reserved: 0,
      maintenance: 0,
    };
    for (const r of roomRows) statusCounts[r.status] += 1;

    return {
      properties: propCount.n,
      rooms: roomRows,
      totalRooms: roomRows.length,
      statusCounts,
      contracts: contractCount.n,
      unpaidCount: debtRow.n,
      owed: debtRow.owed,
      overdueCount: overdueRow.n,
      periodBilled: periodRow.billed,
      periodPaid: periodRow.paid,
      periodDrafts: periodRow.drafts,
      unmatchedCount: unmatchedRow.n,
      pendingInvoices,
    };
  });

  const canEdit = workspace.role !== "staff";
  const [availRooms, availServices, rentersList] =
    canEdit && data.properties > 0
      ? await Promise.all([availableRooms(), activeServices(), renterOptions()])
      : [[], [], []];
  const occupancyPct = data.totalRooms > 0 ? Math.round((data.statusCounts.occupied / data.totalRooms) * 100) : 0;
  const collectedPct = data.periodBilled > 0 ? Math.min(100, Math.round((data.periodPaid / data.periodBilled) * 100)) : 0;

  return (
    <div className="space-y-6">
      {/* Sunlit Workspace Banner in #8DB9FD / #EDE8F8 / #F5B69E */}
      <header className="stayly-atmosphere flex flex-col gap-4 rounded-2xl border border-[#DDD6F3] px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="min-w-0">
          <h1 className="text-xl font-semibold tracking-[-0.02em] text-[#1E1B3A] sm:text-2xl">
            Tổng quan · {workspace.name}
          </h1>
          <p className="mt-1 text-sm text-[#4C466B]">
            Kỳ {periodLabel(currentPeriod)} · {data.properties} nhà trọ · {data.contracts} hợp đồng đang hiệu lực
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
          <ButtonLink href={`/app/readings?period=${pParam}`} variant="secondary">
            <Gauge className="size-4 text-[#3B74E8]" strokeWidth={1.75} aria-hidden="true" />
            <span>Chốt số</span>
          </ButtonLink>
          <ButtonLink href={`/app/invoices?period=${pParam}`} variant="primary">
            <Receipt className="size-4 text-[#8DB9FD]" strokeWidth={1.75} aria-hidden="true" />
            <span>Hóa đơn kỳ này</span>
          </ButtonLink>
        </div>
      </header>

      {data.properties === 0 ? (
        <EmptyState
          icon={<Building2 className="size-5" strokeWidth={1.75} />}
          title="Chưa có nhà trọ nào trong workspace này"
          description="Bắt đầu bằng việc tạo nhà trọ đầu tiên, thêm danh sách phòng và bảng giá điện nước để xuất hóa đơn VietQR hằng tháng."
          action={
            canEdit ? (
              <FormModalButton
                variant="primary"
                title="Thêm nhà trọ mới"
                description="Tạo nhà trọ cùng bảng giá điện nước mặc định để bắt đầu quản lý."
                trigger={
                  <>
                    <Plus className="size-4" strokeWidth={2} aria-hidden="true" />
                    <span>Thêm nhà trọ đầu tiên</span>
                  </>
                }
              >
                <PropertyForm action={createProperty} isNew />
              </FormModalButton>
            ) : null
          }
        />
      ) : (
        <>
          {/* Row 1: 4 Luminous Tinted KPI Cards from #8DB9FD / #EDE8F8 / #F5B69E */}
          <dl className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
            {/* 1. Occupancy — Sky Blue #8DB9FD */}
            <div className="relative rounded-2xl border border-[#8DB9FD]/90 bg-gradient-to-br from-[#DFECFF] via-[#F1F7FF] to-white p-4 transition-colors has-[a:hover]:border-[#3B74E8]">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-xs font-semibold text-[#2E4878]">
                  <Link href="/app/properties" className="after:absolute after:inset-0">
                    Phòng đang thuê
                  </Link>
                </dt>
                <span className="flex size-9 items-center justify-center rounded-xl bg-[#8DB9FD] text-[#1E1B3A]" aria-hidden="true">
                  <DoorOpen className="size-4" strokeWidth={1.85} />
                </span>
              </div>
              <dd className="mt-2 flex items-baseline gap-2">
                <span className="text-2xl font-semibold tracking-tight tabular-nums text-[#1E1B3A]">
                  {data.statusCounts.occupied}/{data.totalRooms}
                </span>
                <span className="rounded-full bg-white/90 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-[#2557B7] ring-1 ring-[#8DB9FD]/60">
                  {occupancyPct}%
                </span>
              </dd>
              <dd className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-white/90 ring-1 ring-[#8DB9FD]/40" aria-hidden="true">
                <div className="h-full rounded-full bg-[#3B74E8]" style={{ width: `${occupancyPct}%` }} />
              </dd>
              <dd className="mt-2 text-xs text-[#4C5E80]">
                {data.statusCounts.vacant > 0 ? `${data.statusCounts.vacant} phòng trống` : "Đã lấp đầy"} · {data.properties} nhà
              </dd>
            </div>

            {/* 2. Monthly Collected — Lavender #EDE8F8 + Indigo #2B244D */}
            <div className="relative rounded-2xl border border-[#D4CAEE] bg-gradient-to-br from-[#EDE8F8] via-[#F6F3FC] to-white p-4 transition-colors has-[a:hover]:border-[#8DB9FD]">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-xs font-semibold text-[#4A3F73]">
                  <Link href={`/app/invoices?period=${pParam}`} className="after:absolute after:inset-0">
                    Đã thu kỳ {periodLabel(currentPeriod)}
                  </Link>
                </dt>
                <span className="flex size-9 items-center justify-center rounded-xl bg-[#2B244D] text-[#8DB9FD]" aria-hidden="true">
                  <CircleDollarSign className="size-4" strokeWidth={1.85} />
                </span>
              </div>
              <dd className="mt-2 text-2xl font-semibold tracking-tight tabular-nums text-[#1E1B3A]">
                {formatVnd(data.periodPaid)}
              </dd>
              <dd className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-white/90 ring-1 ring-[#D4CAEE]" aria-hidden="true">
                <div className="h-full rounded-full bg-[#2B244D]" style={{ width: `${collectedPct}%` }} />
              </dd>
              <dd className="mt-2 text-xs text-[#5E587A]">
                {data.periodBilled > 0
                  ? `${collectedPct}% trên ${formatVnd(data.periodBilled)}`
                  : data.periodDrafts > 0
                    ? `${data.periodDrafts} hóa đơn nháp chờ phát hành`
                    : "Chưa phát hành hóa đơn kỳ này"}
              </dd>
            </div>

            {/* 3. Unpaid Debt — Warm Peach #F5B69E */}
            <div className="relative rounded-2xl border border-[#F5B69E] bg-gradient-to-br from-[#FDE6DC] via-[#FFF4EE] to-white p-4 transition-colors has-[a:hover]:border-[#E0896A]">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-xs font-semibold text-[#7A3F29]">
                  <Link href="/app/invoices?view=debt" className="after:absolute after:inset-0">
                    Công nợ chưa thu
                  </Link>
                </dt>
                <span className="flex size-9 items-center justify-center rounded-xl bg-[#F5B69E] text-[#1E1B3A]" aria-hidden="true">
                  <Receipt className="size-4" strokeWidth={1.85} />
                </span>
              </div>
              <dd
                className={`mt-2 text-2xl font-semibold tracking-tight tabular-nums ${
                  data.owed > 0 ? "text-[#9C3F1E]" : "text-[#1E1B3A]"
                }`}
              >
                {formatVnd(data.owed)}
              </dd>
              <dd className="mt-3 text-xs text-[#7A5447]">
                {data.unpaidCount === 0 ? (
                  "Không có hóa đơn nợ"
                ) : (
                  <>
                    <span>{data.unpaidCount} hóa đơn chưa thu</span>
                    {data.overdueCount > 0 ? (
                      <span className="font-semibold text-red-700"> · {data.overdueCount} quá hạn</span>
                    ) : null}
                  </>
                )}
              </dd>
            </div>

            {/* 4. Unmatched Bank Transfers — Periwinkle Sky + Lavender */}
            <div className="relative rounded-2xl border border-[#C3D8FD] bg-gradient-to-br from-[#E7F0FF] via-[#F2EEFB] to-white p-4 transition-colors has-[a:hover]:border-[#8DB9FD]">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-xs font-semibold text-[#3C467A]">
                  <Link href="/app/payments" className="after:absolute after:inset-0">
                    Tiền vào chờ khớp
                  </Link>
                </dt>
                <span className="flex size-9 items-center justify-center rounded-xl bg-[#8DB9FD]/65 text-[#1E1B3A]" aria-hidden="true">
                  <Wallet className="size-4" strokeWidth={1.85} />
                </span>
              </div>
              <dd className="mt-2 text-2xl font-semibold tracking-tight tabular-nums text-[#1E1B3A]">
                {data.unmatchedCount}
              </dd>
              <dd className="mt-3 text-xs text-[#5E587A]">
                {data.unmatchedCount > 0
                  ? "Giao dịch SePay cần gán hóa đơn"
                  : `${data.contracts} hợp đồng đang hiệu lực`}
              </dd>
            </div>
          </dl>

          {/* Row 2: Actionable Debt List + Visual Room Overview */}
          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
            {/* Pending / Overdue Invoices */}
            <Card className="lg:col-span-7">
              <CardHeader
                title="Hóa đơn chưa thu"
                description="Sắp xếp theo hạn thanh toán gần nhất"
                actions={
                  <ButtonLink href="/app/invoices?view=debt" variant="secondary" size="xs">
                    <span>Xem tất cả</span>
                    <ArrowRight className="size-3.5" aria-hidden="true" />
                  </ButtonLink>
                }
              />
              {data.pendingInvoices.length === 0 ? (
                <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
                  <span className="mb-3 flex size-11 items-center justify-center rounded-2xl bg-[#EDE8F8] text-[#2B244D]" aria-hidden="true">
                    <CheckCircle2 className="size-5 text-[#3B74E8]" strokeWidth={1.75} />
                  </span>
                  <p className="text-sm font-medium text-[#1E1B3A]">Chưa có khoản công nợ nào cần thu</p>
                  <p className="mt-1 max-w-sm text-xs text-[#6C668A]">
                    Khi bạn chốt số điện nước và phát hành hóa đơn kỳ {periodLabel(currentPeriod)}, các phòng chờ thanh toán sẽ hiện ngay tại đây.
                  </p>
                  <div className="mt-4 flex flex-wrap justify-center gap-2">
                    <ButtonLink href={`/app/readings?period=${pParam}`} variant="secondary" size="sm">
                      Chốt số kỳ {periodLabel(currentPeriod)}
                    </ButtonLink>
                    <ButtonLink href={`/app/invoices?period=${pParam}`} variant="peach" size="sm">
                      Tạo hóa đơn tháng
                    </ButtonLink>
                  </div>
                </div>
              ) : (
                <ul className="divide-y divide-[#F0ECFA]">
                  {data.pendingInvoices.map((inv) => {
                    const owed = inv.total - inv.paidAmount;
                    const overdue = inv.dueDate !== null && inv.dueDate < today;
                    return (
                      <li key={inv.id}>
                        <Link
                          href={`/app/invoices/${inv.id}`}
                          className="flex items-center justify-between gap-3 px-5 py-3.5 transition-colors hover:bg-[#FAF8FE]"
                        >
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-semibold text-[#1E1B3A]">Phòng {inv.roomCode}</span>
                              <span className="truncate text-xs text-[#6C668A]">{inv.propertyName}</span>
                              <InvoiceBadge status={inv.status} />
                            </div>
                            <p className="mt-0.5 text-xs text-[#6C668A]">
                              Kỳ {periodLabel(inv.period)}
                              {inv.dueDate ? (
                                <span className={overdue ? " font-medium text-red-700" : ""}>
                                  {" "}
                                  · {overdue ? `Quá hạn từ ${formatDate(inv.dueDate)}` : `Hạn ${formatDate(inv.dueDate)}`}
                                </span>
                              ) : null}
                            </p>
                          </div>
                          <div className="shrink-0 text-right">
                            <p className="text-sm font-semibold tabular-nums text-[#1E1B3A]">{formatVnd(owed)}</p>
                            {inv.paidAmount > 0 ? (
                              <p className="text-[11px] tabular-nums text-[#6C668A]">Tổng {formatVnd(inv.total)}</p>
                            ) : null}
                          </div>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Card>

            {/* Right Column: Room Map + Quick Actions */}
            <div className="flex flex-col gap-6 lg:col-span-5">
              <Card>
                <CardHeader
                  title="Tình trạng phòng"
                  description={
                    <span className="inline-flex flex-wrap items-center gap-x-3 gap-y-1">
                      {(["occupied", "vacant", "reserved", "maintenance"] as RoomStatus[])
                        .filter((s) => data.statusCounts[s] > 0)
                        .map((s) => (
                          <span key={s} className="inline-flex items-center gap-1.5">
                            <span className={`size-2 rounded-full ${ROOM_DOT[s]}`} aria-hidden="true" />
                            <span>
                              {ROOM_STATUS[s].label}: {data.statusCounts[s]}
                            </span>
                          </span>
                        ))}
                    </span>
                  }
                  actions={
                    <ButtonLink href="/app/properties" variant="secondary" size="xs">
                      Quản lý
                    </ButtonLink>
                  }
                />
                {data.rooms.length === 0 ? (
                  <div className="px-5 py-8 text-center text-sm text-[#6C668A]">
                    Chưa có phòng nào.{" "}
                    <Link href="/app/properties" className="font-medium text-[#3B74E8] hover:underline">
                      Mở danh sách nhà
                    </Link>{" "}
                    để thêm phòng.
                  </div>
                ) : (
                  <div className="grid grid-cols-3 gap-2.5 p-4 sm:grid-cols-4">
                    {data.rooms.map((r) => (
                      <Link
                        key={r.id}
                        href={`/app/properties/${r.propertyId}`}
                        title={`${r.propertyName} — Phòng ${r.code} (${ROOM_STATUS[r.status].label})`}
                        className={`flex min-h-12 flex-col justify-between rounded-xl border px-3 py-2 transition-colors ${ROOM_TILE[r.status]}`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="truncate text-xs font-semibold text-[#1E1B3A]">{r.code}</span>
                          <span className={`size-2 shrink-0 rounded-full ${ROOM_DOT[r.status]}`} aria-hidden="true" />
                        </div>
                        <span className="mt-1 truncate text-[11px] text-[#5E587A]">{ROOM_STATUS[r.status].label}</span>
                      </Link>
                    ))}
                  </div>
                )}
              </Card>

              <Card>
                <CardHeader title="Thao tác nhanh" />
                <ul className="divide-y divide-[#F0ECFA]">
                  <li>
                    <Link
                      href={`/app/readings?period=${pParam}`}
                      className="flex items-center justify-between gap-3 px-5 py-3 transition-colors hover:bg-[#FAF8FE]"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-[#8DB9FD]/30 text-[#2557B7]">
                          <Gauge className="size-4" strokeWidth={1.75} aria-hidden="true" />
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-[#1E1B3A]">Chốt chỉ số kỳ {periodLabel(currentPeriod)}</p>
                          <p className="truncate text-xs text-[#6C668A]">Nhập điện, nước cho các phòng đang thuê</p>
                        </div>
                      </div>
                      <ArrowRight className="size-4 shrink-0 text-[#8A83A8]" aria-hidden="true" />
                    </Link>
                  </li>

                  {canEdit ? (
                    <li>
                      <FormModalButton
                        unstyled
                        maxWidth="2xl"
                        title="Tạo hợp đồng thuê mới"
                        description="Chọn phòng trống, điều khoản thuê, người đứng tên và dịch vụ áp dụng."
                        className="flex w-full items-center justify-between gap-3 px-5 py-3 text-left transition-colors hover:bg-[#FAF8FE]"
                        trigger={
                          <>
                            <div className="flex min-w-0 items-center gap-3">
                              <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-[#EDE8F8] text-[#2B244D]">
                                <FilePlus2 className="size-4" strokeWidth={1.75} aria-hidden="true" />
                              </span>
                              <div className="min-w-0">
                                <p className="truncate text-sm font-medium text-[#1E1B3A]">Tạo hợp đồng thuê mới</p>
                                <p className="truncate text-xs text-[#6C668A]">Chọn phòng trống và ghi thông tin người thuê</p>
                              </div>
                            </div>
                            <ArrowRight className="size-4 shrink-0 text-[#8A83A8]" aria-hidden="true" />
                          </>
                        }
                      >
                        <ContractForm
                          mode="create"
                          action={createContract}
                          rooms={availRooms}
                          services={availServices}
                          renterOptions={rentersList}
                          canStoreIdNumber={canStoreIdNumbers()}
                          today={today}
                        />
                      </FormModalButton>
                    </li>
                  ) : null}

                  <li>
                    <Link
                      href="/app/payments"
                      className="flex items-center justify-between gap-3 px-5 py-3 transition-colors hover:bg-[#FAF8FE]"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-[#F5B69E]/45 text-[#9C3F1E]">
                          <Wallet className="size-4" strokeWidth={1.75} aria-hidden="true" />
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-[#1E1B3A]">Kiểm tra tiền vào ngân hàng</p>
                          <p className="truncate text-xs text-[#6C668A]">Gán các khoản chuyển khoản chưa khớp mã</p>
                        </div>
                      </div>
                      <ArrowRight className="size-4 shrink-0 text-[#8A83A8]" aria-hidden="true" />
                    </Link>
                  </li>

                  <li>
                    <Link
                      href="/app/settings"
                      className="flex items-center justify-between gap-3 px-5 py-3 transition-colors hover:bg-[#FAF8FE]"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-[#EEF5FF] text-[#3B74E8]">
                          <Settings2 className="size-4" strokeWidth={1.75} aria-hidden="true" />
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-[#1E1B3A]">Tài khoản nhận tiền &amp; SePay</p>
                          <p className="truncate text-xs text-[#6C668A]">Cài đặt VietQR, tự lập hóa đơn và tự gạch nợ</p>
                        </div>
                      </div>
                      <ArrowRight className="size-4 shrink-0 text-[#8A83A8]" aria-hidden="true" />
                    </Link>
                  </li>
                </ul>
              </Card>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6" aria-hidden="true">
      <div className="h-24 animate-pulse rounded-2xl bg-[#EDE8F8]" />
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="h-[124px] animate-pulse rounded-2xl bg-[#EDE8F8]/80" />
        ))}
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="h-72 animate-pulse rounded-2xl bg-[#EDE8F8]/80 lg:col-span-7" />
        <div className="h-72 animate-pulse rounded-2xl bg-[#EDE8F8]/80 lg:col-span-5" />
      </div>
    </div>
  );
}
