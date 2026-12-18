import { FileText, Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { createContract } from "@/app/actions/contracts";
import { FormModalButton } from "@/components/modal";
import { Card, ContractBadge, EmptyState, PageHeader, PanelSkeleton } from "@/components/ui";
import { requireWorkspace } from "@/lib/auth/dal";
import { activeServices, availableRooms, listContracts, renterOptions, type ContractStatusFilter } from "@/lib/contracts/queries";
import { formatVnd } from "@/lib/money";
import { formatDate } from "@/lib/renters/normalize";
import { canStoreIdNumbers } from "@/lib/renters/pii";
import { todayInVietnam } from "@/lib/time";
import { ContractForm } from "./contract-form";

export const metadata: Metadata = { title: "Hợp đồng · Stayly" };

const TABS: { key: ContractStatusFilter; label: string }[] = [
  { key: "active", label: "Đang hiệu lực" },
  { key: "ended", label: "Đã kết thúc" },
  { key: "all", label: "Tất cả" },
];

export default function ContractsPage({ searchParams }: PageProps<"/app/contracts">) {
  return (
    <Suspense fallback={<PanelSkeleton rows={5} />}>
      <ContractList searchParams={searchParams} />
    </Suspense>
  );
}

async function ContractList({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { workspace } = await requireWorkspace();
  const canEdit = workspace.role !== "staff";
  const raw = (await searchParams).status;
  const filter: ContractStatusFilter = raw === "ended" || raw === "all" ? raw : "active";
  const [list, rooms, services, rentersList] = await Promise.all([
    listContracts(filter),
    canEdit ? availableRooms() : Promise.resolve([]),
    canEdit ? activeServices() : Promise.resolve([]),
    canEdit ? renterOptions() : Promise.resolve([]),
  ]);
  const today = todayInVietnam();
  const canStoreId = canStoreIdNumbers();

  const createModal = (label: string, size: "sm" | "md" = "md") => (
    <FormModalButton
      size={size}
      maxWidth="2xl"
      title="Tạo hợp đồng thuê mới"
      description="Chọn phòng trống, điều khoản thuê, người đứng tên và dịch vụ áp dụng."
      trigger={
        <>
          <Plus className="size-4" strokeWidth={2} aria-hidden="true" />
          <span>{label}</span>
        </>
      }
    >
      <ContractForm
        mode="create"
        action={createContract}
        rooms={rooms}
        services={services}
        renterOptions={rentersList}
        canStoreIdNumber={canStoreId}
        today={today}
      />
    </FormModalButton>
  );

  return (
    <>
      <PageHeader
        title="Hợp đồng"
        description="Theo dõi thời hạn thuê, giá phòng và gửi link cổng người thuê (/r/)."
        actions={canEdit ? createModal("Tạo hợp đồng") : null}
      />

      <nav aria-label="Lọc hợp đồng" className="mb-5 inline-flex rounded-xl bg-[#EDE8F8] p-1 text-sm">
        {TABS.map((t) => (
          <Link
            key={t.key}
            href={t.key === "active" ? "/app/contracts" : `/app/contracts?status=${t.key}`}
            aria-current={filter === t.key ? "page" : undefined}
            className={`rounded-lg px-3.5 py-1.5 font-medium transition-colors ${
              filter === t.key ? "bg-[#2B244D] text-white" : "text-[#4C466B] hover:text-[#1E1B3A]"
            }`}
          >
            {t.label}
          </Link>
        ))}
      </nav>

      {list.length === 0 ? (
        <EmptyState
          icon={<FileText className="size-5" strokeWidth={1.75} />}
          title={filter === "active" ? "Chưa có hợp đồng nào đang hiệu lực" : "Không có hợp đồng nào"}
          description="Tạo hợp đồng mới cho phòng trống để tự động tính tiền phòng và điện nước mỗi tháng."
          action={filter === "active" && canEdit ? createModal("Tạo hợp đồng đầu tiên", "sm") : null}
        />
      ) : (
        <>
          {/* Mobile Cards */}
          <ul className="flex flex-col gap-2.5 md:hidden">
            {list.map((c) => (
              <li key={c.id}>
                <Link
                  href={`/app/contracts/${c.id}`}
                  className="block rounded-2xl border border-[#E4DDF5] bg-white p-4 transition-colors active:bg-[#FAF8FE]"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#1E1B3A]">
                        Phòng {c.roomCode} <span className="font-normal text-[#6C668A]">· {c.propertyName}</span>
                      </p>
                      <p className="mt-0.5 text-xs text-[#6C668A]">
                        {c.renterName ?? "Chưa có người thuê"} · <span className="font-mono">{c.code}</span>
                      </p>
                    </div>
                    <ContractBadge status={c.status} />
                  </div>
                  <div className="mt-3 flex items-center justify-between border-t border-[#F0ECFA] pt-2.5 text-xs">
                    <span className="tabular-nums text-[#6C668A]">
                      {formatDate(c.startDate)} → {c.moveOutDate ? formatDate(c.moveOutDate) : c.endDate ? formatDate(c.endDate) : "không thời hạn"}
                    </span>
                    <span className="text-sm font-semibold tabular-nums text-[#1E1B3A]">{formatVnd(c.rentAmount)}</span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>

          {/* Desktop Table */}
          <Card className="hidden overflow-x-auto md:block">
            <table className="w-full text-sm">
              <thead className="border-b border-[#EDE8F8] bg-[#FAF8FE] text-left text-xs text-[#6C668A]">
                <tr>
                  <th scope="col" className="px-5 py-3 font-medium">Hợp đồng</th>
                  <th scope="col" className="px-3 py-3 font-medium">Phòng</th>
                  <th scope="col" className="px-3 py-3 font-medium">Người thuê</th>
                  <th scope="col" className="px-3 py-3 font-medium">Thời hạn</th>
                  <th scope="col" className="px-3 py-3 text-right font-medium">Giá thuê</th>
                  <th scope="col" className="px-5 py-3 font-medium">Trạng thái</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0ECFA]">
                {list.map((c) => (
                  <tr key={c.id} className="transition-colors hover:bg-[#FAF8FE]">
                    <td className="px-5 py-3.5">
                      <Link href={`/app/contracts/${c.id}`} className="font-mono text-xs font-semibold text-[#3B74E8] hover:text-[#2B244D] hover:underline">
                        {c.code}
                      </Link>
                    </td>
                    <td className="px-3 py-3.5 font-medium text-[#1E1B3A]">
                      {c.roomCode}
                      <span className="block text-xs font-normal text-[#6C668A]">{c.propertyName}</span>
                    </td>
                    <td className="px-3 py-3.5 text-[#1E1B3A]">
                      {c.renterName ?? "—"}
                      {c.renterPhone ? <span className="block text-xs text-[#6C668A]">{c.renterPhone}</span> : null}
                    </td>
                    <td className="px-3 py-3.5 tabular-nums text-[#5E587A]">
                      {formatDate(c.startDate)} → {c.moveOutDate ? formatDate(c.moveOutDate) : c.endDate ? formatDate(c.endDate) : "không thời hạn"}
                    </td>
                    <td className="px-3 py-3.5 text-right font-semibold tabular-nums text-[#1E1B3A]">{formatVnd(c.rentAmount)}</td>
                    <td className="px-5 py-3.5">
                      <ContractBadge status={c.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </>
      )}
    </>
  );
}
