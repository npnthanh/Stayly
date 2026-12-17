import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { logout } from "@/app/actions/auth";
import { isPlatformAdmin } from "@/lib/admin/auth";
import { requireWorkspace } from "@/lib/auth/dal";
import { NavLinks, NavLinksFallback } from "./nav-links";

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-1 flex-col bg-zinc-50">
      <header className="border-b border-zinc-200 bg-white print:hidden">
        <div className="mx-auto flex h-14 w-full max-w-5xl items-center justify-between gap-4 px-4">
          <div className="flex min-w-0 items-center gap-4">
            <Link href="/app" className="font-semibold tracking-tight text-emerald-800">
              Stayly
            </Link>
            <Suspense fallback={<NavLinksFallback />}>
              <NavLinks />
            </Suspense>
          </div>
          <Suspense fallback={<div className="h-5 w-40 animate-pulse rounded bg-zinc-100" />}>
            <AccountBar />
          </Suspense>
        </div>
      </header>
      <div className="mx-auto w-full max-w-5xl flex-1 px-4 py-8">{children}</div>
    </div>
  );
}

async function AccountBar() {
  const { session, workspace } = await requireWorkspace();
  const admin = await isPlatformAdmin(session.user.id);
  return (
    <div className="flex min-w-0 items-center gap-4 text-sm">
      <Link
        href="/workspaces"
        className="truncate rounded-md px-2 py-1 font-medium text-zinc-800 hover:bg-zinc-100"
        title="Đổi nhà trọ"
      >
        {workspace.name} <span aria-hidden="true" className="text-zinc-400">▾</span>
      </Link>
      <span className="hidden text-zinc-500 sm:inline">{session.user.fullName}</span>
      <Link href="/app/settings" className="text-zinc-500 hover:text-zinc-900 hover:underline">
        Cài đặt
      </Link>
      {admin ? (
        <Link href="/admin" className="font-medium text-zinc-700 hover:text-zinc-950 hover:underline">
          Quản trị
        </Link>
      ) : null}
      <form action={logout}>
        <button type="submit" className="text-zinc-500 hover:text-zinc-900 hover:underline">
          Đăng xuất
        </button>
      </form>
    </div>
  );
}
