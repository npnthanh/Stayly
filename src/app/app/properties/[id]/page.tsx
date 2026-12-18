import { FilePlus2, FileText, Pencil, Plus } from "lucide-react";
import type { Metadata } from "next";
import { Suspense } from "react";
import { createContract } from "@/app/actions/contracts";
import { createService, updateProperty, updateService } from "@/app/actions/properties";
import { FormModalButton } from "@/components/modal";
import { ButtonLink, Card, CardHeader, PageHeader, PanelSkeleton, StatusBadge } from "@/components/ui";
import { requireWorkspace } from "@/lib/auth/dal";
import { activeServices, availableRooms, renterOptions } from "@/lib/contracts/queries";
import { formatNumber, formatVnd } from "@/lib/money";
import { CALC_METHOD } from "@/lib/properties/labels";
import { getProperty, listRooms, listServices } from "@/lib/properties/queries";
import { canStoreIdNumbers } from "@/lib/renters/pii";
import { todayInVietnam } from "@/lib/time";
import { ContractForm } from "../../contracts/contract-form";
import { DeleteRoomForm, EditRoomForm } from "../../rooms/[id]/edit/room-edit-forms";
import { PropertyForm } from "../property-form";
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
  const canEdit = workspace.role !== "staff";
  const [roomList, serviceList, availRooms, availServices, rentersList] = await Promise.all([
    listRooms(property.id),
    listServices(property.id),
    canEdit ? availableRooms() : Promise.resolve([]),
    canEdit ? activeServices() : Promise.resolve([]),
    canEdit ? renterOptions() : Promise.resolve([]),
  ]);
  const occupied = roomList.filter((r) => r.status === "occupied").length;
  const today = todayInVietnam();
  const canStoreId = canStoreIdNumbers();

  const renderEditRoomModal = (r: (typeof roomList)[number]) => (
    <FormModalButton
      variant="secondary"
      size="xs"
      title={`Sửa phòng ${r.code}`}
      description={property.name}
      trigger={
        <>
          <Pencil className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
          <span>Sửa</span>
          <span className="sr-only"> phòng {r.code}</span>
        </>
      }
    >
      <EditRoomForm room={r} />
      <div className="mt-6 border-t border-red-200 pt-5">
        <h3 className="text-sm font-semibold text-red-700">Xóa phòng {r.code}</h3>
        {r.hasContracts ? (
          <p className="mt-1.5 text-xs text-[#5E587A]">
            Phòng này đã có hợp đồng nên không xóa được để giữ lịch sử hóa đơn. Đổi trạng thái sang “Đang sửa” nếu không cho thuê nữa.
          </p>
        ) : (
          <DeleteRoomForm roomId={r.id} code={r.code} />
        )}
      </div>
    </FormModalButton>
  );

  const renderCreateContractModal = (r: (typeof roomList)[number]) => (
    <FormModalButton
      variant="sky"
      size="xs"
      maxWidth="2xl"
      title={`Tạo hợp đồng · Phòng ${r.code}`}
      description={`${property.name} · điều khoản thuê, người đứng tên và dịch vụ áp dụng.`}
      trigger={
        <>
          <FilePlus2 className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
          <span>Tạo HĐ</span>
          <span className="sr-only"> phòng {r.code}</span>
        </>
      }
    >
      <ContractForm
        mode="create"
        action={createContract}
        rooms={availRooms}
        initialRoomId={r.id}
        services={availServices}
        renterOptions={rentersList}
        canStoreIdNumber={canStoreId}
        today={today}
      />
    </FormModalButton>
  );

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
            <FormModalButton
              variant="secondary"
              title={`Sửa thông tin · ${property.name}`}
              description="Cập nhật tên nhà, địa chỉ, ngày chốt số và hạn thanh toán."
              trigger={
                <>
                  <Pencil className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                  <span>Sửa thông tin</span>
                </>
              }
            >
              <PropertyForm action={updateProperty.bind(null, property.id)} defaults={property} />
            </FormModalButton>
          ) : null
        }
      />

      <Card className="overflow-hidden">
        <CardHeader
          title="Danh sách phòng"
          description={`${roomList.length} phòng · ${occupied} đang thuê`}
          actions={
            canEdit ? (
              <FormModalButton
                variant="primary"
                size="sm"
                maxWidth="2xl"
                title={`Thêm phòng · ${property.name}`}
                description="Thêm từng phòng lẻ hoặc tạo nhanh hàng loạt theo tầng."
                trigger={
                  <>
                    <Plus className="size-4" strokeWidth={2} aria-hidden="true" />
                    <span>Thêm phòng</span>
                  </>
                }
              >
                <AddRooms propertyId={property.id} />
              </FormModalButton>
            ) : null
          }
        />
        {roomList.length === 0 ? (
          <p className="px-5 py-8 text-center text-sm text-[#6C668A]">
            Nhà này chưa có phòng. Bấm “Thêm phòng” ở góc phải để tạo phòng mới.
          </p>
        ) : (
          <>
            {/* Mobile Room Cards */}
            <ul className="divide-y divide-[#F0ECFA] md:hidden">
              {roomList.map((r) => (
                <li key={r.id} className="flex flex-col gap-3 px-4 py-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-[#1E1B3A]">{r.code}</span>
                        <StatusBadge status={r.status} />
                      </div>
                      <p className="mt-0.5 text-xs text-[#6C668A]">
                        {r.floor != null ? `Tầng ${r.floor}` : "—"}
                        {r.areaM2 ? ` · ${formatNumber(r.areaM2)} m²` : ""}
                      </p>
                    </div>
                    <span className="text-sm font-semibold tabular-nums text-[#1E1B3A]">{formatVnd(r.baseRent)}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {r.contractId ? (
                      <ButtonLink href={`/app/contracts/${r.contractId}`} variant="ghost" size="xs">
                        <FileText className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                        <span>Xem HĐ</span>
                      </ButtonLink>
                    ) : null}
                    {canEdit && !r.contractId && (r.status === "vacant" || r.status === "reserved")
                      ? renderCreateContractModal(r)
                      : null}
                    {canEdit ? renderEditRoomModal(r) : null}
                  </div>
                </li>
              ))}
            </ul>

            {/* Desktop Room Table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-sm">
                <thead className="border-b border-[#EDE8F8] bg-[#FAF8FE] text-left text-xs text-[#6C668A]">
                  <tr>
                    <th scope="col" className="px-5 py-3 font-medium">Phòng</th>
                    <th scope="col" className="px-3 py-3 font-medium">Tầng</th>
                    <th scope="col" className="px-3 py-3 font-medium">Diện tích</th>
                    <th scope="col" className="px-3 py-3 text-right font-medium">Giá thuê</th>
                    <th scope="col" className="px-3 py-3 font-medium">Trạng thái</th>
                    {canEdit ? <th scope="col" className="px-5 py-3 text-right font-medium">Thao tác</th> : null}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0ECFA]">
                  {roomList.map((r) => (
                    <tr key={r.id} className="transition-colors hover:bg-[#FAF8FE]">
                      <td className="px-5 py-3.5 font-semibold text-[#1E1B3A]">{r.code}</td>
                      <td className="px-3 py-3.5 tabular-nums text-[#5E587A]">{r.floor ?? "—"}</td>
                      <td className="px-3 py-3.5 tabular-nums text-[#5E587A]">{r.areaM2 ? `${formatNumber(r.areaM2)} m²` : "—"}</td>
                      <td className="px-3 py-3.5 text-right font-semibold tabular-nums text-[#1E1B3A]">{formatVnd(r.baseRent)}</td>
                      <td className="px-3 py-3.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <StatusBadge status={r.status} />
                          {r.contractId ? (
                            <ButtonLink href={`/app/contracts/${r.contractId}`} variant="ghost" size="xs">
                              <FileText className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                              <span>Xem HĐ</span>
                              <span className="sr-only"> phòng {r.code}</span>
                            </ButtonLink>
                          ) : null}
                        </div>
                      </td>
                      {canEdit ? (
                        <td className="whitespace-nowrap px-5 py-3 text-right">
                          <div className="inline-flex items-center justify-end gap-2">
                            {!r.contractId && (r.status === "vacant" || r.status === "reserved")
                              ? renderCreateContractModal(r)
                              : null}
                            {renderEditRoomModal(r)}
                          </div>
                        </td>
                      ) : null}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </Card>

      <Card className="mt-6 overflow-hidden">
        <div id="services" className="scroll-mt-20">
          <CardHeader
            title="Bảng giá dịch vụ"
            description="Dùng để tính hóa đơn hàng tháng cho các phòng của nhà này."
            actions={
              canEdit ? (
                <FormModalButton
                  variant="primary"
                  size="sm"
                  title={`Thêm dịch vụ · ${property.name}`}
                  description="Tạo khoản điện, nước, rác, wifi hoặc giữ xe áp dụng cho các phòng."
                  trigger={
                    <>
                      <Plus className="size-4" strokeWidth={2} aria-hidden="true" />
                      <span>Thêm dịch vụ</span>
                    </>
                  }
                >
                  <ServiceForm action={createService.bind(null, property.id)} isNew />
                </FormModalButton>
              ) : null
            }
          />
        </div>
        {serviceList.length === 0 ? (
          <p className="px-5 py-8 text-center text-sm text-[#6C668A]">Chưa có dịch vụ nào.</p>
        ) : (
          <ul className="divide-y divide-[#F0ECFA]">
            {serviceList.map((s) => (
              <li
                key={s.id}
                className={`flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 transition-colors hover:bg-[#FAF8FE] ${s.isActive ? "" : "opacity-60"}`}
              >
                <div className="min-w-0">
                  <p className="font-semibold text-[#1E1B3A]">
                    {s.name}
                    {s.isActive ? null : <span className="ml-2 text-xs font-normal text-[#6C668A]">(ngừng áp dụng)</span>}
                  </p>
                  <p className="text-xs text-[#6C668A]">{CALC_METHOD[s.calcMethod].label}</p>
                </div>
                <div className="flex items-center gap-3 sm:gap-4">
                  <p className="text-right text-sm font-semibold tabular-nums text-[#1E1B3A]">
                    {s.calcMethod === "metered_tiered" ? (
                      <>Bậc thang ({s.tiers?.length ?? 0} bậc)</>
                    ) : (
                      <>
                        {formatVnd(s.unitPrice)}
                        <span className="font-normal text-[#6C668A]">/{s.unitName}</span>
                      </>
                    )}
                  </p>
                  {canEdit ? (
                    <FormModalButton
                      variant="secondary"
                      size="xs"
                      title={`Sửa dịch vụ · ${s.name}`}
                      description={property.name}
                      trigger={
                        <>
                          <Pencil className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                          <span>Sửa</span>
                          <span className="sr-only"> {s.name}</span>
                        </>
                      }
                    >
                      <ServiceForm action={updateService.bind(null, s.id)} defaults={s} />
                    </FormModalButton>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
