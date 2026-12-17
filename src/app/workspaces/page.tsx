import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { logout } from "@/app/actions/auth";
import { selectWorkspace } from "@/app/actions/workspace";
import { TenantBadge } from "@/components/ui";
import { isPlatformAdmin } from "@/lib/admin/auth";
import { listWorkspaces, requireSession } from "@/lib/auth/dal";
import { isLocked } from "@/lib/workspace-status";
import { CreateWorkspaceForm } from "./create-workspace-form";

export const metadata: Metadata = { title: "Chọn nhà trọ · Stayly" };

const ROLE_LABEL = { owner: "Chủ", manager: "Quản lý", staff: "Nhân viên" } as const;

export default function WorkspacesPage() {
  return (
    <div className="flex flex-1 flex-col items-center bg-zinc-50 px-4 py-12 sm:py-20">
      <Link href="/" className="mb-8 text-xl font-semibold tracking-tight text-emerald-800">
        Stayly
      </Link>
      <main className="w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm sm:p-8">
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">Chọn nhà trọ</h1>
        <Suspense fallback={<p className="mt-6 text-sm text-zinc-500">Đang tải…</p>}>
          <WorkspaceList />
        </Suspense>
      </main>
    </div>
  );
}

async function WorkspaceList() {
  const session = await requireSession();
  const [workspaces, admin] = await Promise.all([listWorkspaces(session.user.id), isPlatformAdmin(session.user.id)]);

  return (
    <>
      <p className="mt-1 text-sm text-zinc-600">
        Đăng nhập với <span className="font-medium text-zinc-800">{session.user.email}</span>
      </p>

      {workspaces.length > 0 ? (
        <ul className="mt-6 flex flex-col gap-2">
          {workspaces.map((w) => (
            <li key={w.id}>
              {isLocked(w.status) ? (
                <div className="flex w-full items-center justify-between gap-3 rounded-lg border border-zinc-200 bg-zinc-50 px-4 py-3">
                  <span>
                    <span className="block font-medium text-zinc-500">{w.name}</span>
                    <span className="block text-sm text-zinc-500">Liên hệ Stayly để mở lại.</span>
                  </span>
                  <TenantBadge status={w.status} />
                </div>
              ) : (
                <form action={selectWorkspace}>
                  <input type="hidden" name="tenantId" value={w.id} />
                  <button
                    type="submit"
                    className="flex w-full items-center justify-between rounded-lg border border-zinc-200 px-4 py-3 text-left transition hover:border-emerald-600 hover:bg-emerald-50"
                  >
                    <span className="font-medium text-zinc-900">{w.name}</span>
                    <span className="flex items-center gap-2 text-sm text-zinc-500">
                      {w.id === session.activeTenantId ? <span className="text-emerald-700">Đang dùng</span> : null}
                      {ROLE_LABEL[w.role]}
                    </span>
                  </button>
                </form>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-6 rounded-lg bg-zinc-50 px-4 py-3 text-sm text-zinc-600">
          Bạn chưa thuộc nhà trọ nào. Tạo mới bên dưới, hoặc nhờ chủ trọ mời bạn vào.
        </p>
      )}

      <div className="mt-8 border-t border-zinc-200 pt-6">
        <h2 className="font-medium text-zinc-900">Tạo nhà trọ mới</h2>
        <CreateWorkspaceForm />
      </div>

      {admin ? (
        <p className="mt-6 text-center">
          <Link href="/admin" className="text-sm font-medium text-zinc-700 hover:text-zinc-950 hover:underline">
            Vào trang quản trị Stayly →
          </Link>
        </p>
      ) : null}

      <form action={logout} className="mt-6 text-center">
        <button type="submit" className="text-sm text-zinc-500 hover:text-zinc-800 hover:underline">
          Đăng xuất
        </button>
      </form>
    </>
  );
}
