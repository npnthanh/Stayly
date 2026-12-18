import { Search, Users } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Card, EmptyState, PageHeader, PanelSkeleton } from "@/components/ui";
import { requireWorkspace } from "@/lib/auth/dal";
import { listRenters } from "@/lib/contracts/queries";
import { maskIdNumber } from "@/lib/renters/normalize";

export const metadata: Metadata = { title: "Người thuê · Stayly" };

export default function RentersPage({ searchParams }: PageProps<"/app/renters">) {
  return (
    <>
      <PageHeader title="Người thuê" description="Người thuê được thêm khi tạo hợp đồng hoặc thêm người ở cùng." />
      <Suspense fallback={<PanelSkeleton rows={5} />}>
        <RenterList searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function RenterList({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireWorkspace();
  const raw = (await searchParams).q;
  const q = typeof raw === "string" ? raw.slice(0, 100) : "";
  const list = await listRenters(q);

  return (
    <>
      <form role="search" className="mb-5 flex max-w-md gap-2">
        <label htmlFor="renter-q" className="sr-only">
          Tìm người thuê
        </label>
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#8A83A8]" aria-hidden="true" />
          <input
            id="renter-q"
            name="q"
            type="search"
            defaultValue={q}
            placeholder="Tên, số điện thoại hoặc 4 số cuối CCCD"
            className="h-10 w-full rounded-xl border border-[#DDD6F3] bg-white pr-3 pl-9 text-base text-[#1E1B3A] placeholder:text-[#8E87AA] outline-none transition-colors hover:border-[#8DB9FD] focus:border-[#3B74E8] focus:ring-3 focus:ring-[#8DB9FD]/30 sm:text-sm"
          />
        </div>
        <button
          type="submit"
          className="h-10 rounded-xl bg-[#2B244D] px-4 text-sm font-medium text-white shadow-[0_1px_2px_rgba(30,27,58,0.14)] transition-all duration-150 hover:-translate-y-px hover:bg-[#1E173B] hover:shadow-[0_6px_16px_-6px_rgba(43,36,77,0.5)] active:translate-y-0 active:scale-[0.98]"
        >
          Tìm
        </button>
      </form>

      {list.length === 0 ? (
        <EmptyState
          icon={<Users className="size-5" strokeWidth={1.75} />}
          title={q ? `Không tìm thấy “${q}”` : "Chưa có người thuê nào"}
          description={q ? "Thử tìm bằng 4 số cuối CCCD hoặc số điện thoại." : "Tạo hợp đồng để thêm người thuê đầu tiên."}
        />
      ) : (
        <>
          {/* Mobile Cards */}
          <ul className="flex flex-col gap-2.5 md:hidden">
            {list.map((r) => (
              <li key={r.id}>
                <Link
                  href={`/app/renters/${r.id}`}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-[#E4DDF5] bg-white p-4 active:bg-[#FAF8FE]"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-[#1E1B3A]">{r.fullName}</p>
                    <p className="mt-0.5 text-xs tabular-nums text-[#6C668A]">
                      {r.phone ?? "Chưa có SĐT"}
                      {r.idNumberLast4 ? ` · CCCD ${maskIdNumber(r.idNumberLast4)}` : ""}
                    </p>
                  </div>
                  {r.roomCode ? (
                    <span className="shrink-0 rounded-full bg-[#EEF5FF] px-2.5 py-1 text-xs font-medium text-[#2557B7]">
                      Phòng {r.roomCode}
                    </span>
                  ) : (
                    <span className="shrink-0 text-xs text-[#8A83A8]">Đã trả</span>
                  )}
                </Link>
              </li>
            ))}
          </ul>

          {/* Desktop Table */}
          <Card className="hidden overflow-x-auto md:block">
            <table className="w-full text-sm">
              <thead className="border-b border-[#EDE8F8] bg-[#FAF8FE] text-left text-xs text-[#6C668A]">
                <tr>
                  <th scope="col" className="px-5 py-3 font-medium">Họ tên</th>
                  <th scope="col" className="px-3 py-3 font-medium">Điện thoại</th>
                  <th scope="col" className="px-3 py-3 font-medium">CCCD</th>
                  <th scope="col" className="px-5 py-3 font-medium">Đang ở</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0ECFA]">
                {list.map((r) => (
                  <tr key={r.id} className="transition-colors hover:bg-[#FAF8FE]">
                    <td className="px-5 py-3.5">
                      <Link href={`/app/renters/${r.id}`} className="font-medium text-[#3B74E8] hover:text-[#2B244D] hover:underline">
                        {r.fullName}
                      </Link>
                    </td>
                    <td className="px-3 py-3.5 tabular-nums text-[#4C466B]">{r.phone ?? "—"}</td>
                    <td className="px-3 py-3.5 font-mono text-xs tabular-nums text-[#4C466B]">{maskIdNumber(r.idNumberLast4) ?? "—"}</td>
                    <td className="px-5 py-3.5">
                      {r.contractId ? (
                        <Link
                          href={`/app/contracts/${r.contractId}`}
                          className="inline-flex rounded-full bg-[#EEF5FF] px-2.5 py-0.5 text-xs font-medium text-[#2557B7] hover:bg-[#D7E7FF]"
                        >
                          Phòng {r.roomCode}
                        </Link>
                      ) : (
                        <span className="text-[#8A83A8]">Không</span>
                      )}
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
