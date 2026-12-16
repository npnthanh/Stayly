import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Card, PageHeader, PanelSkeleton } from "@/components/ui";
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
      <form role="search" className="mb-4 flex max-w-md gap-2">
        <label htmlFor="renter-q" className="sr-only">
          Tìm người thuê
        </label>
        <input
          id="renter-q"
          name="q"
          type="search"
          defaultValue={q}
          placeholder="Tên, số điện thoại hoặc 4 số cuối CCCD"
          className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
        />
        <button type="submit" className="rounded-lg border border-zinc-300 bg-white px-4 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50">
          Tìm
        </button>
      </form>

      {list.length === 0 ? (
        <Card className="p-8 text-center text-zinc-600">
          {q ? `Không tìm thấy người thuê nào khớp “${q}”.` : "Chưa có người thuê nào. Tạo hợp đồng để thêm người thuê đầu tiên."}
        </Card>
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-zinc-50 text-left text-zinc-500">
              <tr>
                <th scope="col" className="px-5 py-2.5 font-medium">Họ tên</th>
                <th scope="col" className="px-3 py-2.5 font-medium">Điện thoại</th>
                <th scope="col" className="px-3 py-2.5 font-medium">CCCD</th>
                <th scope="col" className="px-5 py-2.5 font-medium">Đang ở</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {list.map((r) => (
                <tr key={r.id} className="hover:bg-zinc-50">
                  <td className="px-5 py-3">
                    <Link href={`/app/renters/${r.id}`} className="font-medium text-emerald-700 hover:underline">
                      {r.fullName}
                    </Link>
                  </td>
                  <td className="px-3 py-3 tabular-nums text-zinc-700">{r.phone ?? "—"}</td>
                  <td className="px-3 py-3 tabular-nums text-zinc-700">{maskIdNumber(r.idNumberLast4) ?? "—"}</td>
                  <td className="px-5 py-3">
                    {r.contractId ? (
                      <Link href={`/app/contracts/${r.contractId}`} className="text-zinc-800 hover:underline">
                        Phòng {r.roomCode}
                      </Link>
                    ) : (
                      <span className="text-zinc-400">Không</span>
                    )}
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
