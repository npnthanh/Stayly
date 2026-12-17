import type { Metadata } from "next";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { logout } from "@/app/actions/auth";
import { requirePlatformAdmin } from "@/lib/admin/auth";
import { AdminNav, AdminNavFallback } from "./nav-links";

export const metadata: Metadata = { robots: { index: false, follow: false } };

/*
 * Stayly staff area. The layout's check is for the header only: every admin query
 * and action calls requirePlatformAdmin() again, because pages render in parallel
 * with their layout and must not rely on it.
 */
export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-1 flex-col bg-zinc-50">
      <header className="bg-zinc-900">
        <div className="mx-auto flex h-14 w-full max-w-6xl items-center justify-between gap-4 px-4">
          <div className="flex min-w-0 items-center gap-4">
            <Link href="/admin" className="font-semibold tracking-tight text-white">
              Stayly <span className="rounded bg-amber-400 px-1.5 py-0.5 text-xs font-semibold text-zinc-900">Admin</span>
            </Link>
            <Suspense fallback={<AdminNavFallback />}>
              <AdminNav />
            </Suspense>
          </div>
          <Suspense fallback={<div className="h-5 w-40 animate-pulse rounded bg-white/10" />}>
            <AdminAccount />
          </Suspense>
        </div>
      </header>
      <div className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">{children}</div>
    </div>
  );
}

async function AdminAccount() {
  const session = await requirePlatformAdmin();
  return (
    <div className="flex min-w-0 items-center gap-4 text-sm">
      <span className="hidden truncate text-zinc-300 sm:inline">{session.user.fullName}</span>
      <Link href="/workspaces" className="text-zinc-300 hover:text-white hover:underline">
        Về app
      </Link>
      <form action={logout}>
        <button type="submit" className="text-zinc-300 hover:text-white hover:underline">
          Đăng xuất
        </button>
      </form>
    </div>
  );
}
