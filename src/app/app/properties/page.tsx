import { ArrowRight, Building2, MapPin, Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { createProperty } from "@/app/actions/properties";
import { FormModalButton } from "@/components/modal";
import { EmptyState, PageHeader, PanelSkeleton } from "@/components/ui";
import { requireWorkspace } from "@/lib/auth/dal";
import { listProperties } from "@/lib/properties/queries";
import { PropertyForm } from "./property-form";

export const metadata: Metadata = { title: "Nhà & phòng · Stayly" };

export default function PropertiesPage() {
  return (
    <>
      <PageHeader
        title="Nhà & phòng"
        description="Quản lý danh sách nhà trọ, sơ đồ phòng và bảng giá điện nước."
        actions={
          <FormModalButton
            title="Thêm nhà trọ mới"
            description="Nhập tên nhà, địa chỉ và ngày chốt số điện nước hàng tháng."
            trigger={
              <>
                <Plus className="size-4" strokeWidth={2} aria-hidden="true" />
                <span>Thêm nhà</span>
              </>
            }
          >
            <PropertyForm action={createProperty} isNew />
          </FormModalButton>
        }
      />
      <Suspense fallback={<PanelSkeleton />}>
        <PropertyList />
      </Suspense>
    </>
  );
}

async function PropertyList() {
  const { workspace } = await requireWorkspace();
  const list = await listProperties();
  const canEdit = workspace.role !== "staff";

  if (list.length === 0) {
    return (
      <EmptyState
        icon={<Building2 className="size-5" strokeWidth={1.75} />}
        title="Chưa có nhà trọ nào"
        description="Thêm nhà trước, rồi thêm phòng và bảng giá điện nước cho nhà đó."
        action={
          canEdit ? (
            <FormModalButton
              title="Thêm nhà trọ mới"
              description="Nhập tên nhà, địa chỉ và ngày chốt số điện nước hàng tháng."
              trigger={
                <>
                  <Plus className="size-4" strokeWidth={2} aria-hidden="true" />
                  <span>Thêm nhà đầu tiên</span>
                </>
              }
            >
              <PropertyForm action={createProperty} isNew />
            </FormModalButton>
          ) : null
        }
      />
    );
  }

  return (
    <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {list.map((p) => {
        const pct = p.rooms > 0 ? Math.round((p.occupied / p.rooms) * 100) : 0;
        return (
          <li key={p.id}>
            <Link
              href={`/app/properties/${p.id}`}
              className="group flex h-full flex-col justify-between overflow-hidden rounded-2xl border border-[#DDD6F3] bg-white transition-colors hover:border-[#8DB9FD]"
            >
              <div className="bg-gradient-to-br from-[#E6F0FF] via-[#F2EEFB] to-[#FCECE4] p-5">
                <div className="flex items-start justify-between gap-3">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-white text-[#2B244D] ring-1 ring-[#DDD6F3]">
                    <Building2 className="size-5 text-[#3B74E8]" strokeWidth={1.75} aria-hidden="true" />
                  </span>
                  <span className="rounded-full bg-white/90 px-2.5 py-0.5 text-xs font-semibold tabular-nums text-[#2557B7] ring-1 ring-[#8DB9FD]/60">
                    {pct}% lấp đầy
                  </span>
                </div>
                <p className="mt-4 text-base font-semibold text-[#1E1B3A]">{p.name}</p>
                {p.address ? (
                  <p className="mt-1 flex items-center gap-1 truncate text-xs text-[#4C466B]">
                    <MapPin className="size-3.5 shrink-0 text-[#5E587A]" aria-hidden="true" />
                    <span className="truncate">{p.address}</span>
                  </p>
                ) : null}
              </div>

              <div className="p-5 pt-4">
                <div className="h-2 w-full overflow-hidden rounded-full bg-[#EDE8F8]" aria-hidden="true">
                  <div className="h-full rounded-full bg-[#3B74E8]" style={{ width: `${pct}%` }} />
                </div>
                <div className="mt-4 flex items-end justify-between border-t border-[#F0ECFA] pt-3.5">
                  <dl className="flex gap-5 text-xs">
                    <div>
                      <dt className="text-[#6C668A]">Tổng</dt>
                      <dd className="mt-0.5 text-sm font-semibold tabular-nums text-[#1E1B3A]">{p.rooms}</dd>
                    </div>
                    <div>
                      <dt className="text-[#6C668A]">Đang thuê</dt>
                      <dd className="mt-0.5 text-sm font-semibold tabular-nums text-[#2557B7]">{p.occupied}</dd>
                    </div>
                    <div>
                      <dt className="text-[#6C668A]">Trống</dt>
                      <dd className="mt-0.5 text-sm font-semibold tabular-nums text-[#9C3F1E]">{p.vacant}</dd>
                    </div>
                  </dl>
                  <ArrowRight className="size-4 text-[#8A83A8] transition-transform group-hover:translate-x-0.5 group-hover:text-[#2B244D]" aria-hidden="true" />
                </div>
              </div>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
