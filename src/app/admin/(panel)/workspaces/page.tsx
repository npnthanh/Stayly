import { Search } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { CustomSelect } from "@/components/custom-select";
import { Card, PageHeader, PanelSkeleton, TenantBadge } from "@/components/ui";
import { PAGE_SIZE, listTenants } from "@/lib/admin/queries";
import { formatDay } from "@/lib/time";
import { TENANT_STATUS, TENANT_STATUSES } from "@/lib/workspace-status";

export const metadata: Metadata = { title: "Chủ trọ · Quản trị Stayly" };

export default function AdminWorkspacesPage({ searchParams }: PageProps<"/admin/workspaces">) {
  return (
    <>
      <PageHeader title="Chủ trọ" description="Mỗi workspace là một chủ trọ hoặc đơn vị quản lý." />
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
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#8A83A8]" aria-hidden="true" />
          <input
            id="admin-q"
            name="q"
            defaultValue={q}
            placeholder="Tên nhà trọ, email hoặc tên chủ trọ"
            className="h-10 w-full rounded-xl border border-[#DDD6F3] bg-white pr-3 pl-9 text-base text-[#1E1B3A] outline-none transition-colors hover:border-[#8DB9FD] focus:border-[#3B74E8] focus:ring-3 focus:ring-[#8DB9FD]/30 sm:text-sm"
          />
        </div>
        <label className="sr-only" htmlFor="admin-status">
          Trạng thái
        </label>
        <div className="sm:w-48">
          <CustomSelect
            key={status ?? ""}
            id="admin-status"
            name="status"
            defaultValue={status ?? ""}
            aria-label="Lọc theo trạng thái"
            className="!h-10"
            options={[
              { value: "", label: "Mọi trạng thái" },
              ...TENANT_STATUSES.map((s) => ({ value: s, label: TENANT_STATUS[s].label })),
            ]}
          />
        </div>
        <button
          type="submit"
          className="h-10 rounded-xl bg-[#2B244D] px-4 text-sm font-medium text-white shadow-[0_1px_2px_rgba(30,27,58,0.14)] transition-all duration-150 hover:-translate-y-px hover:bg-[#1E173B] hover:shadow-[0_6px_16px_-6px_rgba(43,36,77,0.5)] active:translate-y-0 active:scale-[0.98]"
        >
          Lọc
        </button>
      </form>

      <div className="flex flex-wrap items-center gap-2 text-xs text-[#6C668A]">
        <span>
          {total} workspace{q || status ? " khớp bộ lọc" : ""}
        </span>
        {q || status ? (
          <Link
            href="/admin/workspaces"
            className="inline-flex h-7 items-center rounded-lg border border-[#D8CEF2] bg-white px-2.5 text-xs font-medium text-[#2B244D] transition-all duration-150 hover:-translate-y-px hover:border-[#8DB9FD] hover:bg-[#EEF5FF] active:scale-[0.98]"
          >
            Bỏ lọc
          </Link>
        ) : null}
      </div>

      {/* Mobile Cards */}
      <ul className="flex flex-col gap-2.5 md:hidden">
        {rows.map((t) => (
          <li key={t.id}>
            <Link
              href={`/admin/workspaces/${t.id}`}
              className="block rounded-2xl border border-[#E4DDF5] bg-white p-4 active:bg-[#FAF8FE]"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-[#1E1B3A]">{t.name}</p>
                  <p className="truncate text-xs text-[#6C668A]">{t.ownerEmail ?? t.slug}</p>
                </div>
                <TenantBadge status={t.status} />
              </div>
              <div className="mt-3 flex items-center justify-between border-t border-[#F0ECFA] pt-2.5 text-xs text-[#5E587A]">
                <span>Gói {t.planName ?? "—"}</span>
                <span className="font-semibold tabular-nums text-[#1E1B3A]">
                  {t.rooms}
                  {t.maxRooms !== null ? `/${t.maxRooms}` : ""} phòng
                </span>
              </div>
            </Link>
          </li>
        ))}
        {rows.length === 0 ? (
          <li className="rounded-2xl border border-[#E4DDF5] bg-white p-6 text-center text-sm text-[#6C668A]">
            Không có workspace nào.
          </li>
        ) : null}
      </ul>

      {/* Desktop Table */}
      <Card className="hidden overflow-x-auto md:block">
        <table className="w-full min-w-[760px] text-sm">
          <thead className="border-b border-[#EDE8F8] bg-[#FAF8FE] text-left text-xs text-[#6C668A]">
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
          <tbody className="divide-y divide-[#F0ECFA]">
            {rows.map((t) => (
              <tr key={t.id} className="transition-colors hover:bg-[#FAF8FE]">
                <td className="px-4 py-3.5">
                  <Link href={`/admin/workspaces/${t.id}`} className="font-medium text-[#3B74E8] hover:text-[#2B244D] hover:underline">
                    {t.name}
                  </Link>
                  <div className="font-mono text-xs text-[#6C668A]">{t.slug}</div>
                </td>
                <td className="px-4 py-3.5">
                  <div className="text-[#1E1B3A]">{t.ownerName ?? "—"}</div>
                  <div className="text-xs text-[#6C668A]">{t.ownerEmail ?? ""}</div>
                </td>
                <td className="px-4 py-3.5 text-[#4C466B]">{t.planName ?? "—"}</td>
                <td
                  className={`px-4 py-3.5 text-right tabular-nums ${t.maxRooms !== null && t.rooms > t.maxRooms ? "font-semibold text-red-700" : "text-[#1E1B3A]"}`}
                >
                  {t.rooms}
                  {t.maxRooms !== null ? <span className="text-[#8A83A8]">/{t.maxRooms}</span> : null}
                </td>
                <td className="px-4 py-3.5">
                  <TenantBadge status={t.status} />
                  {t.status === "trialing" ? <div className="mt-1 text-xs text-[#6C668A]">tới {formatDay(t.trialEndsAt)}</div> : null}
                </td>
                <td className="px-4 py-3.5 text-[#5E587A]">{formatDay(t.lastLogin)}</td>
                <td className="px-4 py-3.5 text-[#5E587A]">{formatDay(t.createdAt)}</td>
              </tr>
            ))}
            {rows.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-[#6C668A]">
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
            <Link
              href={pageHref(page - 1)}
              className="inline-flex h-9 items-center rounded-xl border border-[#D8CEF2] bg-white px-3.5 text-xs font-medium text-[#2B244D] transition-all duration-150 hover:-translate-y-px hover:border-[#8DB9FD] hover:bg-[#EEF5FF] active:scale-[0.98]"
            >
              ← Trang trước
            </Link>
          ) : (
            <span />
          )}
          <span className="text-xs text-[#6C668A]">
            Trang {page}/{pages}
          </span>
          {page < pages ? (
            <Link
              href={pageHref(page + 1)}
              className="inline-flex h-9 items-center rounded-xl border border-[#D8CEF2] bg-white px-3.5 text-xs font-medium text-[#2B244D] transition-all duration-150 hover:-translate-y-px hover:border-[#8DB9FD] hover:bg-[#EEF5FF] active:scale-[0.98]"
            >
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
