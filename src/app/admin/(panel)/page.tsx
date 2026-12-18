import { ArrowRight, Building2, DoorOpen, Receipt, Users } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ButtonLink, Card, CardHeader, PageHeader, PanelSkeleton, TenantBadge } from "@/components/ui";
import { overview } from "@/lib/admin/queries";
import { formatDay } from "@/lib/time";
import { TENANT_STATUSES } from "@/lib/workspace-status";

export const metadata: Metadata = { title: "Quản trị · Stayly" };

export default function AdminHome() {
  return (
    <>
      <PageHeader title="Tổng quan hệ thống" description="Số liệu tổng hợp toàn nền tảng Stayly (không truy cập dữ liệu người thuê)." />
      <Suspense fallback={<PanelSkeleton rows={4} />}>
        <Overview />
      </Suspense>
    </>
  );
}

async function Overview() {
  const o = await overview();
  const now = new Date();

  const cards = [
    {
      label: "Workspace",
      value: o.workspaces,
      hint: `+${o.new7d} trong 7 ngày · +${o.new30d} trong 30 ngày`,
      icon: Building2,
      tint: "bg-[#8DB9FD] text-[#1E1B3A]",
      surface: "border-[#8DB9FD]/90 bg-gradient-to-br from-[#DFECFF] via-[#F2F7FF] to-white",
    },
    {
      label: "Tài khoản",
      value: o.users,
      icon: Users,
      tint: "bg-[#2B244D] text-[#8DB9FD]",
      surface: "border-[#D4CAEE] bg-gradient-to-br from-[#EDE8F8] via-[#F6F3FC] to-white",
    },
    {
      label: "Phòng đang quản lý",
      value: o.rooms,
      hint: `${o.activeContracts} hợp đồng hiệu lực`,
      icon: DoorOpen,
      tint: "bg-[#F5B69E] text-[#1E1B3A]",
      surface: "border-[#F5B69E] bg-gradient-to-br from-[#FDE6DC] via-[#FFF4EE] to-white",
    },
    {
      label: "Hóa đơn phát hành",
      value: o.invoices30d,
      hint: "30 ngày qua",
      icon: Receipt,
      tint: "bg-[#8DB9FD]/65 text-[#1E1B3A]",
      surface: "border-[#C3D8FD] bg-gradient-to-br from-[#E7F0FF] via-[#F2EEFB] to-white",
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <dl className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <div key={c.label} className={`rounded-2xl border p-4 ${c.surface}`}>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-xs font-semibold text-[#4C466B]">{c.label}</dt>
                <span className={`flex size-9 items-center justify-center rounded-xl ${c.tint}`} aria-hidden="true">
                  <Icon className="size-4" strokeWidth={1.85} />
                </span>
              </div>
              <dd className="mt-2 text-2xl font-semibold tabular-nums text-[#1E1B3A]">{c.value}</dd>
              {c.hint ? <dd className="mt-1.5 text-xs text-[#5E587A]">{c.hint}</dd> : null}
            </div>
          );
        })}
      </dl>

      <Card>
        <CardHeader title="Theo trạng thái workspace" />
        <ul className="flex flex-wrap gap-2.5 p-5">
          {TENANT_STATUSES.map((s) => (
            <li key={s}>
              <Link
                href={`/admin/workspaces?status=${s}`}
                className="inline-flex items-center gap-2 rounded-xl border border-[#E4DDF5] bg-[#FAF8FE] px-3 py-2 text-sm transition-all duration-150 hover:-translate-y-px hover:border-[#8DB9FD] hover:bg-white hover:shadow-[0_4px_12px_-6px_rgba(59,116,232,0.35)] active:translate-y-0 active:scale-[0.98]"
              >
                <TenantBadge status={s} />
                <span className="font-semibold tabular-nums text-[#1E1B3A]">{o.statusCounts[s] ?? 0}</span>
              </Link>
            </li>
          ))}
        </ul>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Sắp hết dùng thử" description="Hết hạn trong 7 ngày tới hoặc đã hết mà chưa chuyển gói." />
          {o.expiring.length ? (
            <ul className="divide-y divide-[#F0ECFA]">
              {o.expiring.map((t) => {
                const ended = t.trialEndsAt !== null && t.trialEndsAt < now;
                return (
                  <li key={t.id} className="flex items-center justify-between gap-4 px-5 py-3.5">
                    <div className="min-w-0">
                      <Link href={`/admin/workspaces/${t.id}`} className="font-medium text-[#1E1B3A] hover:text-[#3B74E8] hover:underline">
                        {t.name}
                      </Link>
                      <p className="truncate text-xs text-[#6C668A]">{t.ownerEmail ?? "—"}</p>
                    </div>
                    <span className={`shrink-0 text-xs ${ended ? "font-semibold text-red-700" : "text-[#5E587A]"}`}>
                      {ended ? "Đã hết " : "Hết "}
                      {formatDay(t.trialEndsAt)}
                    </span>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="px-5 py-6 text-sm text-[#6C668A]">Không có workspace nào sắp hết dùng thử.</p>
          )}
        </Card>

        <Card>
          <CardHeader
            title="Mới đăng ký"
            actions={
              <ButtonLink href="/admin/workspaces" variant="secondary" size="xs" className="group">
                <span>Xem tất cả</span>
                <ArrowRight className="size-3.5 transition-transform duration-150 group-hover:translate-x-0.5" aria-hidden="true" />
              </ButtonLink>
            }
          />
          {o.newest.length ? (
            <ul className="divide-y divide-[#F0ECFA]">
              {o.newest.map((t) => (
                <li key={t.id} className="flex items-center justify-between gap-4 px-5 py-3.5">
                  <div className="min-w-0">
                    <Link href={`/admin/workspaces/${t.id}`} className="font-medium text-[#1E1B3A] hover:text-[#3B74E8] hover:underline">
                      {t.name}
                    </Link>
                    <p className="truncate text-xs text-[#6C668A]">
                      {t.ownerEmail ?? "—"} · {formatDay(t.createdAt)}
                    </p>
                  </div>
                  <TenantBadge status={t.status} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-5 py-6 text-sm text-[#6C668A]">Chưa có workspace nào.</p>
          )}
        </Card>
      </div>
    </div>
  );
}
