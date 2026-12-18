"use client";

import { Menu, X } from "lucide-react";
import Link from "next/link";
import { Suspense, useCallback, useEffect, useState, type ReactNode } from "react";
import { BrandLogo } from "@/components/brand";
import { AdminNav, AdminNavFallback, AdminRouteWatcher } from "./nav-links";

export function AdminShell({
  accountSlot,
  children,
}: {
  accountSlot: ReactNode;
  children: ReactNode;
}) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const closeDrawer = useCallback(() => setDrawerOpen(false), []);

  useEffect(() => {
    if (!drawerOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDrawerOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [drawerOpen]);

  return (
    <div className="flex min-h-dvh flex-1 bg-[#F5F2FC]">
      <Suspense fallback={null}>
        <AdminRouteWatcher onRouteChange={closeDrawer} />
      </Suspense>

      {/* Desktop Left Sidebar — Light Lavender/White harmonized with Stayly palette */}
      <aside className="hidden w-60 shrink-0 flex-col border-r border-[#E4DDF5] bg-white lg:sticky lg:top-0 lg:flex lg:h-dvh print:hidden">
        <div className="flex h-15 items-center border-b border-[#EDE8F8] bg-gradient-to-r from-[#EEF5FF]/70 via-[#FAF8FE] to-[#FFF4EE]/70 px-4">
          <Link href="/admin" className="transition-opacity hover:opacity-85">
            <BrandLogo tone="admin" />
          </Link>
        </div>

        <Suspense fallback={<AdminNavFallback />}>
          <AdminNav />
        </Suspense>

        <div className="border-t border-[#EDE8F8] bg-[#FAF8FE]/80 p-3">{accountSlot}</div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Tablet & Mobile Topbar */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-[#E4DDF5] bg-white/95 px-3 backdrop-blur-sm sm:px-5 lg:hidden print:hidden">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Mở menu quản trị"
              aria-expanded={drawerOpen}
              className="flex size-10 items-center justify-center rounded-xl text-[#4C466B] transition-colors hover:bg-[#EDE8F8] hover:text-[#1E1B3A]"
            >
              <Menu className="size-5" strokeWidth={1.75} />
            </button>
            <Link href="/admin">
              <BrandLogo tone="admin" />
            </Link>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1360px] flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>

      {/* Mobile Drawer */}
      {drawerOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Menu quản trị"
          className="fixed inset-0 z-50 flex lg:hidden print:hidden"
        >
          <div className="fixed inset-0 bg-[#1E1B3A]/40 backdrop-blur-[2px]" onClick={closeDrawer} aria-hidden="true" />
          <div className="relative z-10 flex h-full w-72 max-w-[85vw] flex-col border-r border-[#E4DDF5] bg-white shadow-xl">
            <div className="flex h-14 items-center justify-between border-b border-[#EDE8F8] bg-gradient-to-r from-[#EEF5FF]/70 via-[#FAF8FE] to-[#FFF4EE]/70 px-4">
              <Link href="/admin" onClick={closeDrawer}>
                <BrandLogo tone="admin" />
              </Link>
              <button
                type="button"
                onClick={closeDrawer}
                aria-label="Đóng menu quản trị"
                className="flex size-10 items-center justify-center rounded-xl text-[#4C466B] transition-colors hover:bg-[#EDE8F8] hover:text-[#1E1B3A]"
              >
                <X className="size-5" strokeWidth={1.75} />
              </button>
            </div>
            <Suspense fallback={<AdminNavFallback />}>
              <AdminNav onNavigate={closeDrawer} />
            </Suspense>
            <div className="border-t border-[#EDE8F8] bg-[#FAF8FE]/80 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
              {accountSlot}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
