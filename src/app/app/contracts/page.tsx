import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ButtonLink, Card, ContractBadge, PageHeader, PanelSkeleton } from "@/components/ui";
import { requireWorkspace } from "@/lib/auth/dal";
import { listContracts, type ContractStatusFilter } from "@/lib/contracts/queries";
import { formatVnd } from "@/lib/money";
import { formatDate } from "@/lib/renters/normalize";

export const metadata: Metadata = { title: "Hợp đồng · Stayly" };

const TABS: { key: ContractStatusFilter; label: string }[] = [
  { key: "active", label: "Đang hiệu lực" },
  { key: "ended", label: "Đã kết thúc" },
  { key: "all", label: "Tất cả" },
];

export default function ContractsPage({ searchParams }: PageProps<"/app/contracts">) {
  return (
    <>
      <PageHeader title="Hợp đồng" actions={<ButtonLink href="/app/contracts/new">Tạo hợp đồng</ButtonLink>} />
      <Suspense fallback={<PanelSkeleton rows={4} />}>
        <ContractList searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function ContractList({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireWorkspace();
  const raw = (await searchParams).status;
  const filter: ContractStatusFilter = raw === "ended" || raw === "all" ? raw : "active";
  const list = await listContracts(filter);

  return (
    <>
      <nav aria-label="Lọc hợp đồng" className="mb-4 inline-flex rounded-lg bg-zinc-100 p-1 text-sm">
        {TABS.map((t) => (
          <Link
            key={t.key}
            href={t.key === "active" ? "/app/contracts" : `/app/contracts?status=${t.key}`}
            aria-current={filter === t.key ? "page" : undefined}
            className={`rounded-md px-3 py-1.5 font-medium transition ${
              filter === t.key ? "bg-white text-zinc-900 shadow-sm" : "text-zinc-600 hover:text-zinc-900"
            }`}
          >
            {t.label}
          </Link>
        ))}
      </nav>

      {list.length === 0 ? (
        <Card className="p-8 text-center text-zinc-600">
          {filter === "active" ? "Chưa có hợp đồng nào đang hiệu lực." : "Không có hợp đồng nào."}
        </Card>
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-zinc-50 text-left text-zinc-500">
              <tr>
                <th scope="col" className="px-5 py-2.5 font-medium">Hợp đồng</th>
                <th scope="col" className="px-3 py-2.5 font-medium">Phòng</th>
                <th scope="col" className="px-3 py-2.5 font-medium">Người thuê</th>
                <th scope="col" className="px-3 py-2.5 font-medium">Thời hạn</th>
                <th scope="col" className="px-3 py-2.5 text-right font-medium">Giá thuê</th>
                <th scope="col" className="px-5 py-2.5 font-medium">Trạng thái</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {list.map((c) => (
                <tr key={c.id} className="hover:bg-zinc-50">
                  <td className="px-5 py-3">
                    <Link href={`/app/contracts/${c.id}`} className="font-medium text-emerald-700 hover:underline">
                      {c.code}
                    </Link>
                  </td>
                  <td className="px-3 py-3 text-zinc-900">
                    {c.roomCode}
                    <span className="block text-xs text-zinc-500">{c.propertyName}</span>
                  </td>
                  <td className="px-3 py-3 text-zinc-900">
                    {c.renterName ?? "—"}
                    {c.renterPhone ? <span className="block text-xs text-zinc-500">{c.renterPhone}</span> : null}
                  </td>
                  <td className="px-3 py-3 tabular-nums text-zinc-600">
                    {formatDate(c.startDate)} → {c.moveOutDate ? formatDate(c.moveOutDate) : c.endDate ? formatDate(c.endDate) : "không thời hạn"}
                  </td>
                  <td className="px-3 py-3 text-right tabular-nums text-zinc-900">{formatVnd(c.rentAmount)}</td>
                  <td className="px-5 py-3">
                    <ContractBadge status={c.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </>
  );
}
