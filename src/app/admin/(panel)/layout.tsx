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
        <Suspense fallback={<div className="h-9 animate-pulse rounded-xl bg-white/10" />}>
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
  return (
    <div className="flex items-center justify-between gap-2">
      <div className="min-w-0">
        <p className="truncate text-xs font-medium text-white">{session.user.fullName}</p>
        <p className="truncate text-[11px] text-[#A8A0C8]">{session.user.email}</p>
      </div>
      <form action={adminLogout}>
        <button
          type="submit"
          title="Đăng xuất quản trị"
          aria-label="Đăng xuất quản trị"
          className="flex size-8 items-center justify-center rounded-lg text-[#C5BEE0] transition-colors hover:bg-white/10 hover:text-white"
        >
          <LogOut className="size-4" strokeWidth={1.75} />
        </button>
      </form>
    </div>
  );
}
