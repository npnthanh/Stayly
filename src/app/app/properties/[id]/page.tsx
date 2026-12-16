import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { createService } from "@/app/actions/properties";
import { ButtonLink, Card, PageHeader, PanelSkeleton, StatusBadge } from "@/components/ui";
import { requireWorkspace } from "@/lib/auth/dal";
import { formatNumber, formatVnd } from "@/lib/money";
import { CALC_METHOD } from "@/lib/properties/labels";
import { getProperty, listRooms, listServices } from "@/lib/properties/queries";
import { ServiceForm } from "../service-form";
import { AddRooms } from "./room-forms";

export const metadata: Metadata = { title: "Chi tiết nhà · Stayly" };

export default function PropertyPage({ params }: PageProps<"/app/properties/[id]">) {
  return (
    <Suspense fallback={<PanelSkeleton rows={5} />}>
      <PropertyDetail params={params} />
    </Suspense>
  );
}

async function PropertyDetail({ params }: { params: Promise<{ id: string }> }) {
  const { workspace } = await requireWorkspace();
  const property = await getProperty((await params).id);
  const [roomList, serviceList] = await Promise.all([listRooms(property.id), listServices(property.id)]);
  const canEdit = workspace.role !== "staff";
  const occupied = roomList.filter((r) => r.status === "occupied").length;

  return (
    <>
      <PageHeader
        title={property.name}
        description={
          <>
            {property.address ? <>{property.address} · </> : null}
            Chốt số ngày {property.billingDay}, hạn trả {property.paymentDueDays} ngày sau đó
          </>
        }
        back={{ href: "/app/properties", label: "Nhà & phòng" }}
        actions={
          canEdit ? (
            <ButtonLink href={`/app/properties/${property.id}/edit`} variant="secondary">
              Sửa thông tin
            </ButtonLink>
          ) : null
        }
      />

      <Card className="overflow-hidden">
        <div className="flex items-baseline justify-between border-b border-zinc-200 px-5 py-4">
          <h2 className="font-semibold text-zinc-900">Phòng</h2>
          <p className="text-sm text-zinc-500">
            {roomList.length} phòng · {occupied} đang thuê
          </p>
        </div>
        {roomList.length === 0 ? (
          <p className="px-5 py-8 text-center text-zinc-600">Nhà này chưa có phòng. Thêm phòng ở bên dưới.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-zinc-50 text-left text-zinc-500">
                <tr>
                  <th scope="col" className="px-5 py-2.5 font-medium">Phòng</th>
                  <th scope="col" className="px-3 py-2.5 font-medium">Tầng</th>
                  <th scope="col" className="px-3 py-2.5 font-medium">Diện tích</th>
                  <th scope="col" className="px-3 py-2.5 text-right font-medium">Giá thuê</th>
                  <th scope="col" className="px-3 py-2.5 font-medium">Trạng thái</th>
                  {canEdit ? <th scope="col" className="px-5 py-2.5"><span className="sr-only">Thao tác</span></th> : null}
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {roomList.map((r) => (
                  <tr key={r.id} className="hover:bg-zinc-50">
                    <td className="px-5 py-3 font-medium text-zinc-900">{r.code}</td>
                    <td className="px-3 py-3 tabular-nums text-zinc-600">{r.floor ?? "—"}</td>
                    <td className="px-3 py-3 tabular-nums text-zinc-600">{r.areaM2 ? `${formatNumber(r.areaM2)} m²` : "—"}</td>
                    <td className="px-3 py-3 text-right tabular-nums text-zinc-900">{formatVnd(r.baseRent)}</td>
                    <td className="px-3 py-3">
                      <StatusBadge status={r.status} />
                      {r.contractId ? (
                        <Link href={`/app/contracts/${r.contractId}`} className="ml-2 text-zinc-600 hover:underline">
                          Xem HĐ<span className="sr-only"> phòng {r.code}</span>
                        </Link>
                      ) : null}
                    </td>
                    {canEdit ? (
                      <td className="whitespace-nowrap px-5 py-3 text-right">
                        {!r.contractId && (r.status === "vacant" || r.status === "reserved") ? (
                          <Link href={`/app/contracts/new?roomId=${r.id}`} className="mr-4 font-medium text-emerald-700 hover:underline">
                            Tạo HĐ<span className="sr-only"> phòng {r.code}</span>
                          </Link>
                        ) : null}
                        <Link href={`/app/rooms/${r.id}/edit`} className="font-medium text-emerald-700 hover:underline">
                          Sửa<span className="sr-only"> phòng {r.code}</span>
                        </Link>
                      </td>
                    ) : null}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {canEdit ? (
          <div className="border-t border-zinc-200 bg-zinc-50/50 px-5 py-5">
            <AddRooms propertyId={property.id} />
          </div>
        ) : null}
      </Card>

      <Card className="mt-8 overflow-hidden">
        <div id="services" className="scroll-mt-20 border-b border-zinc-200 px-5 py-4">
          <h2 className="font-semibold text-zinc-900">Bảng giá dịch vụ</h2>
          <p className="mt-0.5 text-sm text-zinc-500">Dùng để tính hóa đơn hàng tháng cho các phòng của nhà này.</p>
        </div>
        {serviceList.length === 0 ? (
          <p className="px-5 py-8 text-center text-zinc-600">Chưa có dịch vụ nào.</p>
        ) : (
          <ul className="divide-y divide-zinc-100">
            {serviceList.map((s) => (
              <li key={s.id} className={`flex items-center justify-between gap-4 px-5 py-3 ${s.isActive ? "" : "opacity-60"}`}>
                <div className="min-w-0">
                  <p className="font-medium text-zinc-900">
                    {s.name}
                    {s.isActive ? null : <span className="ml-2 text-xs font-normal text-zinc-500">(ngừng áp dụng)</span>}
                  </p>
                  <p className="text-sm text-zinc-500">{CALC_METHOD[s.calcMethod].label}</p>
                </div>
                <div className="flex items-center gap-5">
                  <p className="text-right text-sm tabular-nums text-zinc-900">
                    {s.calcMethod === "metered_tiered" ? (
                      <>Bậc thang ({s.tiers?.length ?? 0} bậc)</>
                    ) : (
                      <>
                        {formatVnd(s.unitPrice)}
                        <span className="text-zinc-500">/{s.unitName}</span>
                      </>
                    )}
                  </p>
                  {canEdit ? (
                    <Link href={`/app/services/${s.id}/edit`} className="text-sm font-medium text-emerald-700 hover:underline">
                      Sửa<span className="sr-only"> {s.name}</span>
                    </Link>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        )}
        {canEdit ? (
          <details className="group border-t border-zinc-200 bg-zinc-50/50">
            <summary className="cursor-pointer list-none px-5 py-4 font-medium text-emerald-700 hover:underline">
              + Thêm dịch vụ
            </summary>
            <div className="px-5 pb-5">
              <ServiceForm action={createService.bind(null, property.id)} isNew />
            </div>
          </details>
        ) : null}
      </Card>
    </>
  );
}
