import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Card, CardHeader, PageHeader, PanelSkeleton, TenantBadge } from "@/components/ui";
import { overview } from "@/lib/admin/queries";
import { formatDay } from "@/lib/time";
import { TENANT_STATUSES } from "@/lib/workspace-status";

export const metadata: Metadata = { title: "Quản trị · Stayly" };

export default function AdminHome() {
  return (
    <>
      <PageHeader title="Tổng quan" />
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
    { label: "Workspace", value: o.workspaces, hint: `+${o.new7d} trong 7 ngày, +${o.new30d} trong 30 ngày` },
    { label: "Tài khoản", value: o.users },
    { label: "Phòng đang quản lý", value: o.rooms, hint: `${o.activeContracts} hợp đồng hiệu lực` },
    { label: "Hóa đơn phát hành", value: o.invoices30d, hint: "30 ngày qua" },
  ];

  return (
    <div className="flex flex-col gap-6">
      <dl className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {cards.map((c) => (
          <div key={c.label} className="rounded-xl border border-zinc-200 bg-white p-4">
            <dt className="text-sm text-zinc-500">{c.label}</dt>
            <dd className="mt-1 text-2xl font-semibold tabular-nums text-zinc-900">{c.value}</dd>
            {c.hint ? <dd className="text-sm text-zinc-500">{c.hint}</dd> : null}
          </div>
        ))}
      </dl>

      <Card>
        <CardHeader title="Theo trạng thái" />
        <ul className="flex flex-wrap gap-2 p-5">
          {TENANT_STATUSES.map((s) => (
            <li key={s}>
              <Link
                href={`/admin/workspaces?status=${s}`}
                className="inline-flex items-center gap-2 rounded-lg border border-zinc-200 px-3 py-2 text-sm hover:border-zinc-400"
              >
                <TenantBadge status={s} />
                <span className="font-semibold tabular-nums text-zinc-900">{o.statusCounts[s] ?? 0}</span>
              </Link>
            </li>
          ))}
        </ul>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Sắp hết dùng thử" description="Hết hạn trong 7 ngày tới hoặc đã hết mà chưa chuyển gói." />
          {o.expiring.length ? (
            <ul className="divide-y divide-zinc-100">
              {o.expiring.map((t) => {
                const ended = t.trialEndsAt !== null && t.trialEndsAt < now;
                return (
                  <li key={t.id} className="flex items-center justify-between gap-4 px-5 py-3">
                    <div className="min-w-0">
                      <Link href={`/admin/workspaces/${t.id}`} className="font-medium text-zinc-900 hover:underline">
                        {t.name}
                      </Link>
                      <p className="truncate text-sm text-zinc-500">{t.ownerEmail ?? "—"}</p>
                    </div>
                    <span className={`shrink-0 text-sm ${ended ? "font-medium text-red-700" : "text-zinc-600"}`}>
                      {ended ? "Đã hết " : "Hết "}
                      {formatDay(t.trialEndsAt)}
                    </span>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="px-5 py-4 text-sm text-zinc-500">Không có.</p>
          )}
        </Card>

        <Card>
          <CardHeader
            title="Mới đăng ký"
            actions={
              <Link href="/admin/workspaces" className="text-sm font-medium text-emerald-700 hover:underline">
                Xem tất cả
              </Link>
            }
          />
          {o.newest.length ? (
            <ul className="divide-y divide-zinc-100">
              {o.newest.map((t) => (
                <li key={t.id} className="flex items-center justify-between gap-4 px-5 py-3">
                  <div className="min-w-0">
                    <Link href={`/admin/workspaces/${t.id}`} className="font-medium text-zinc-900 hover:underline">
                      {t.name}
                    </Link>
                    <p className="truncate text-sm text-zinc-500">
                      {t.ownerEmail ?? "—"} · {formatDay(t.createdAt)}
                    </p>
                  </div>
                  <TenantBadge status={t.status} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-5 py-4 text-sm text-zinc-500">Chưa có workspace nào.</p>
          )}
        </Card>
      </div>
    </div>
  );
}
