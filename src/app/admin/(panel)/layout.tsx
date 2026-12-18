import { LogOut } from "lucide-react";
import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import { adminLogout } from "@/app/actions/admin-auth";
import { requirePlatformAdmin } from "@/lib/admin/auth";
import { AdminShell } from "./admin-shell";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <AdminShell
      accountSlot={
        <Suspense fallback={<div className="h-9 animate-pulse rounded-xl bg-[#EDE8F8]" />}>
          <AdminAccount />
        </Suspense>
      }
    >
      {children}
    </AdminShell>
  );
}

async function AdminAccount() {
  const session = await requirePlatformAdmin();
  const initial = (session.user.fullName || session.user.email || "A").trim().charAt(0).toUpperCase();
  return (
    <div className="flex items-center justify-between gap-2">
      <div className="flex min-w-0 items-center gap-2.5">
        <span
          aria-hidden="true"
          className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[#FDE6DC] text-xs font-semibold text-[#9C3F1E] ring-1 ring-[#F5B69E]"
        >
          {initial}
        </span>
        <div className="min-w-0">
          <p className="truncate text-xs font-semibold text-[#1E1B3A]">{session.user.fullName}</p>
          <p className="truncate text-[11px] text-[#6C668A]">{session.user.email}</p>
        </div>
      </div>
      <form action={adminLogout}>
        <button
          type="submit"
          title="Đăng xuất quản trị"
          aria-label="Đăng xuất quản trị"
          className="flex size-8 shrink-0 items-center justify-center rounded-lg text-[#6C668A] transition-colors hover:bg-red-50 hover:text-red-600"
        >
          <LogOut className="size-4" strokeWidth={1.75} />
        </button>
      </form>
    </div>
  );
}
