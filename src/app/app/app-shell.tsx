"use client";

import { Menu, PanelLeftClose, PanelLeftOpen, X } from "lucide-react";
import Link from "next/link";
import { Suspense, useCallback, useEffect, useState, type ReactNode } from "react";
import { BrandLogo } from "@/components/brand";
import {
  MobileBottomNav,
  MobileBottomNavFallback,
  NavLinks,
  NavLinksFallback,
  RouteChangeWatcher,
} from "./nav-links";

export function AppShell({
  workspaceSlot,
  mobileWorkspaceSlot,
  accountSlot,
  children,
}: {
  workspaceSlot: ReactNode;
  mobileWorkspaceSlot: ReactNode;
  accountSlot: ReactNode;
  children: ReactNode;
}) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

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
        <RouteChangeWatcher onRouteChange={closeDrawer} />
      </Suspense>

      {/* Desktop / Laptop Left Sidebar — Soft Lavender & Sky wash */}
      <aside
        className={`hidden shrink-0 flex-col border-r border-[#DDD6F3] bg-gradient-to-b from-[#EDE8F8] via-[#F2EEFB] to-[#EAF2FF] transition-[width] duration-200 lg:sticky lg:top-0 lg:flex lg:h-dvh print:hidden ${
          collapsed ? "w-[72px]" : "w-56 xl:w-62"
        }`}
      >
        <div
          className={`flex h-15 items-center border-b border-[#DDD6F3]/80 px-3.5 ${
            collapsed ? "justify-center" : "justify-between"
          }`}
        >
          <Link href="/app" className="flex items-center rounded-lg focus-visible:outline-offset-4">
            <BrandLogo compact={collapsed} />
          </Link>
          {!collapsed ? (
            <button
              type="button"
              onClick={() => setCollapsed(true)}
              aria-label="Thu gọn thanh bên"
              title="Thu gọn thanh bên"
              className="flex size-8 items-center justify-center rounded-lg text-[#7F78A0] transition-colors hover:bg-[#EDE8F8] hover:text-[#2B244D]"
            >
              <PanelLeftClose className="size-4" strokeWidth={1.75} />
            </button>
          ) : null}
        </div>

        {collapsed ? (
          <div className="flex justify-center border-b border-[#EDE8F8] py-2">
            <button
              type="button"
              onClick={() => setCollapsed(false)}
              aria-label="Mở rộng thanh bên"
              title="Mở rộng thanh bên"
              className="flex size-9 items-center justify-center rounded-xl text-[#4C466B] transition-colors hover:bg-[#EDE8F8] hover:text-[#1E1B3A]"
            >
              <PanelLeftOpen className="size-4" strokeWidth={1.75} />
            </button>
          </div>
        ) : (
          <div className="border-b border-[#EDE8F8] px-3 py-3">{workspaceSlot}</div>
        )}

        <Suspense fallback={<NavLinksFallback collapsed={collapsed} />}>
          <NavLinks collapsed={collapsed} />
        </Suspense>

        {!collapsed ? (
          <div className="border-t border-[#DDD6F3]/80 bg-white/75 p-3">{accountSlot}</div>
        ) : null}
      </aside>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Tablet & Mobile Top Header */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-[#DDD6F3] bg-[#EDE8F8]/90 px-3 backdrop-blur-sm sm:px-5 lg:hidden print:hidden">
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Mở danh mục"
              aria-expanded={drawerOpen}
              className="flex size-10 items-center justify-center rounded-xl text-[#4C466B] transition-colors hover:bg-[#EDE8F8] hover:text-[#1E1B3A]"
            >
              <Menu className="size-5" strokeWidth={1.75} />
            </button>
            <Link href="/app" className="flex items-center">
              <BrandLogo />
            </Link>
          </div>
          <div className="min-w-0">{mobileWorkspaceSlot}</div>
        </header>

        {/* Main Workspace Canvas */}
        <main className="mx-auto w-full max-w-[1360px] flex-1 px-4 pt-6 pb-24 sm:px-6 md:pb-10 lg:px-8 lg:py-8 print:max-w-none print:p-0">
          {children}
        </main>
      </div>

      {/* Tablet & Mobile Slide-over Drawer */}
      {drawerOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Danh mục ứng dụng"
          className="fixed inset-0 z-50 flex lg:hidden print:hidden"
        >
          <div
            className="fixed inset-0 bg-[#1E1B3A]/35 backdrop-blur-[1px] transition-opacity"
            onClick={closeDrawer}
            aria-hidden="true"
          />
          <div className="relative z-10 flex h-full w-72 max-w-[85vw] flex-col border-r border-[#DDD6F3] bg-gradient-to-b from-[#EDE8F8] via-[#F2EEFB] to-[#EAF2FF]">
            <div className="flex h-14 items-center justify-between border-b border-[#EDE8F8] px-4">
              <Link href="/app" onClick={closeDrawer}>
                <BrandLogo />
              </Link>
              <button
                type="button"
                onClick={closeDrawer}
                aria-label="Đóng danh mục"
                className="flex size-10 items-center justify-center rounded-xl text-[#5E587A] hover:bg-[#EDE8F8] hover:text-[#1E1B3A]"
              >
                <X className="size-5" strokeWidth={1.75} />
              </button>
            </div>

            <div className="border-b border-[#EDE8F8] px-3 py-3">{workspaceSlot}</div>

            <Suspense fallback={<NavLinksFallback />}>
              <NavLinks onNavigate={closeDrawer} />
            </Suspense>

            <div className="border-t border-[#EDE8F8] bg-[#FAF8FE] p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
              {accountSlot}
            </div>
          </div>
        </div>
      ) : null}

      {/* Mobile Bottom Navigation */}
      <Suspense fallback={<MobileBottomNavFallback onOpenMore={() => setDrawerOpen(true)} />}>
        <MobileBottomNav onOpenMore={() => setDrawerOpen(true)} />
      </Suspense>
    </div>
  );
}
