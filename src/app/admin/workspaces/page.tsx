import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Card, PageHeader, PanelSkeleton, TenantBadge } from "@/components/ui";
import { PAGE_SIZE, listTenants } from "@/lib/admin/queries";
import { formatDay } from "@/lib/time";
import { TENANT_STATUS, TENANT_STATUSES } from "@/lib/workspace-status";

export const metadata: Metadata = { title: "Chủ trọ · Quản trị Stayly" };

export default function AdminWorkspacesPage({ searchParams }: PageProps<"/admin/workspaces">) {
  return (
    <>
      <PageHeader title="Chủ trọ" description="Mỗi workspace là một chủ trọ hoặc công ty quản lý." />
      <Suspense fallback={<PanelSkeleton rows={6} />}>
        <WorkspaceTable searchParams={searchParams} />
      </Suspense>
    </>
  );
}

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

async function WorkspaceTable({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const q = one(sp.q)?.slice(0, 100) ?? "";
  const statusParam = one(sp.status);
  const status = TENANT_STATUSES.find((s) => s === statusParam);
  const pageParam = Number(one(sp.page));
  const { rows, total, page } = await listTenants({
    q,
    status,
    page: Number.isInteger(pageParam) && pageParam > 0 ? pageParam : 1,
  });
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const pageHref = (p: number) => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (status) params.set("status", status);
    if (p > 1) params.set("page", String(p));
    const s = params.toString();
    return `/admin/workspaces${s ? `?${s}` : ""}`;
  };

  return (
    <div className="flex flex-col gap-4">
      <form className="flex flex-col gap-2 sm:flex-row" role="search">
        <label className="sr-only" htmlFor="admin-q">
          Tìm
        </label>
        <input
          id="admin-q"
          name="q"
          defaultValue={q}
          placeholder="Tên nhà trọ, email hoặc tên chủ trọ"
          className="h-10 flex-1 rounded-lg border border-zinc-300 bg-white px-3 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
        />
        <label className="sr-only" htmlFor="admin-status">
          Trạng thái
        </label>
        <select
          key={status ?? ""}
          id="admin-status"
          name="status"
          defaultValue={status ?? ""}
          className="h-10 rounded-lg border border-zinc-300 bg-white px-3 outline-none focus:border-emerald-600"
        >
          <option value="">Mọi trạng thái</option>
          {TENANT_STATUSES.map((s) => (
            <option key={s} value={s}>
              {TENANT_STATUS[s].label}
            </option>
          ))}
        </select>
        <button type="submit" className="h-10 rounded-lg bg-zinc-900 px-4 text-sm font-medium text-white hover:bg-zinc-700">
          Lọc
        </button>
      </form>

      <p className="text-sm text-zinc-500">
        {total} workspace{q || status ? " khớp bộ lọc" : ""}
        {q || status ? (
          <>
            {" · "}
            <Link href="/admin/workspaces" className="text-emerald-700 hover:underline">
              Bỏ lọc
            </Link>
          </>
        ) : null}
      </p>

      <Card className="overflow-x-auto">
        <table className="w-full min-w-[760px] text-sm">
          <thead className="border-b border-zinc-200 text-left text-zinc-500">
            <tr>
              <th className="px-4 py-3 font-medium">Workspace</th>
              <th className="px-4 py-3 font-medium">Chủ trọ</th>
              <th className="px-4 py-3 font-medium">Gói</th>
              <th className="px-4 py-3 text-right font-medium">Phòng</th>
              <th className="px-4 py-3 font-medium">Trạng thái</th>
              <th className="px-4 py-3 font-medium">Đăng nhập gần nhất</th>
              <th className="px-4 py-3 font-medium">Ngày tạo</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100">
            {rows.map((t) => (
              <tr key={t.id} className="hover:bg-zinc-50">
                <td className="px-4 py-3">
                  <Link href={`/admin/workspaces/${t.id}`} className="font-medium text-zinc-900 hover:underline">
                    {t.name}
                  </Link>
                  <div className="text-zinc-500">{t.slug}</div>
                </td>
                <td className="px-4 py-3">
                  <div className="text-zinc-900">{t.ownerName ?? "—"}</div>
                  <div className="text-zinc-500">{t.ownerEmail ?? ""}</div>
                </td>
                <td className="px-4 py-3 text-zinc-700">{t.planName ?? "—"}</td>
                <td
                  className={`px-4 py-3 text-right tabular-nums ${t.maxRooms !== null && t.rooms > t.maxRooms ? "font-medium text-red-700" : "text-zinc-700"}`}
                >
                  {t.rooms}
                  {t.maxRooms !== null ? <span className="text-zinc-400">/{t.maxRooms}</span> : null}
                </td>
                <td className="px-4 py-3">
                  <TenantBadge status={t.status} />
                  {t.status === "trialing" ? <div className="mt-1 text-xs text-zinc-500">tới {formatDay(t.trialEndsAt)}</div> : null}
                </td>
                <td className="px-4 py-3 text-zinc-700">{formatDay(t.lastLogin)}</td>
                <td className="px-4 py-3 text-zinc-700">{formatDay(t.createdAt)}</td>
              </tr>
            ))}
            {rows.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-6 text-center text-zinc-500">
                  Không có workspace nào.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </Card>

      {pages > 1 ? (
        <nav aria-label="Trang" className="flex items-center justify-between text-sm">
          {page > 1 ? (
            <Link href={pageHref(page - 1)} className="text-emerald-700 hover:underline">
              ← Trang trước
            </Link>
          ) : (
            <span />
          )}
          <span className="text-zinc-500">
            Trang {page}/{pages}
          </span>
          {page < pages ? (
            <Link href={pageHref(page + 1)} className="text-emerald-700 hover:underline">
              Trang sau →
            </Link>
          ) : (
            <span />
          )}
        </nav>
      ) : null}
    </div>
  );
}
