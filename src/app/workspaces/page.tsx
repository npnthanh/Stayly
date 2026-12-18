import { ArrowRight, Building2, LogOut } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { logout } from "@/app/actions/auth";
import { selectWorkspace } from "@/app/actions/workspace";
import { BrandLogo } from "@/components/brand";
import { TenantBadge } from "@/components/ui";
import { listWorkspaces, requireSession } from "@/lib/auth/dal";
import { isBillingLocked, isLocked } from "@/lib/workspace-status";
import { CreateWorkspaceForm } from "./create-workspace-form";

export const metadata: Metadata = { title: "Chọn nhà trọ · Stayly" };

const ROLE_LABEL = { owner: "Chủ trọ", manager: "Quản lý", staff: "Nhân viên" } as const;

export default function WorkspacesPage() {
  return (
    <div className="stayly-atmosphere flex min-h-dvh flex-1 flex-col items-center px-4 py-12 sm:py-16">
      <Link href="/" className="mb-8">
        <BrandLogo />
      </Link>
      <main className="w-full max-w-lg rounded-2xl border border-[#DDD6F3] bg-white p-6 sm:p-8">
        <h1 className="text-2xl font-semibold tracking-[-0.02em] text-[#1E1B3A]">Chọn nhà trọ</h1>
        <Suspense fallback={<p className="mt-6 text-sm text-[#6C668A]">Đang tải danh sách…</p>}>
          <WorkspaceList />
        </Suspense>
      </main>
    </div>
  );
}

async function WorkspaceList() {
  const session = await requireSession();
  const workspaces = await listWorkspaces(session.user.id);

  return (
    <>
      <p className="mt-1 text-sm text-[#5E587A]">
        Đăng nhập với <span className="font-medium text-[#1E1B3A]">{session.user.email}</span>
      </p>

      {workspaces.length > 0 ? (
        <ul className="mt-6 flex flex-col gap-2.5">
          {workspaces.map((w) => (
            <li key={w.id}>
              {isLocked(w.status) && !isBillingLocked(w) ? (
                <div className="flex w-full items-center justify-between gap-3 rounded-xl border border-[#E4DDF5] bg-[#FAF8FE] px-4 py-3.5">
                  <div className="min-w-0">
                    <span className="block truncate font-medium text-[#6C668A]">{w.name}</span>
                    <span className="block text-xs text-[#6C668A]">Liên hệ Stayly để mở lại.</span>
                  </div>
                  <TenantBadge status={w.status} />
                </div>
              ) : (
                <form action={selectWorkspace}>
                  <input type="hidden" name="tenantId" value={w.id} />
                  <button
                    type="submit"
                    className="group flex w-full items-center justify-between gap-3 rounded-xl border border-[#DDD6F3] bg-white px-4 py-3.5 text-left transition-colors hover:border-[#8DB9FD] hover:bg-[#F5F9FF]"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-[#EDE8F8] text-[#2B244D] group-hover:bg-[#8DB9FD]/30">
                        <Building2 className="size-4" strokeWidth={1.75} aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <span className="block truncate text-sm font-semibold text-[#1E1B3A]">{w.name}</span>
                        <span className="block text-xs text-[#6C668A]">
                          {ROLE_LABEL[w.role]}
                          {isBillingLocked(w) ? (
                            <span className="ml-2 font-medium text-[#B4472A]">· Tạm khóa vì chưa gia hạn</span>
                          ) : null}
                          {w.id === session.activeTenantId ? (
                            <span className="ml-2 font-medium text-[#3B74E8]">· Đang mở</span>
                          ) : null}
                        </span>
                      </div>
                    </div>
                    <ArrowRight className="size-4 shrink-0 text-[#8A83A8] transition-transform group-hover:translate-x-0.5 group-hover:text-[#2B244D]" aria-hidden="true" />
                  </button>
                </form>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-6 rounded-xl border border-[#EDE8F8] bg-[#FAF8FE] px-4 py-3.5 text-sm text-[#5E587A]">
          Bạn chưa thuộc nhà trọ nào. Tạo khu trọ mới bên dưới để bắt đầu.
        </p>
      )}

      <div className="mt-8 border-t border-[#EDE8F8] pt-6">
        <h2 className="text-sm font-semibold text-[#1E1B3A]">Tạo nhà trọ mới</h2>
        <CreateWorkspaceForm />
      </div>

      <form action={logout} className="mt-6 text-center">
        <button
          type="submit"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#6C668A] hover:text-[#1E1B3A] hover:underline"
        >
          <LogOut className="size-4" strokeWidth={1.75} aria-hidden="true" />
          <span>Đăng xuất</span>
        </button>
      </form>
    </>
  );
}
