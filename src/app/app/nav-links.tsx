"use client";

import {
  Building2,
  CreditCard,
  FileText,
  Gauge,
  LayoutDashboard,
  Menu,
  Receipt,
  Settings,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";

export type NavItem = {
  href: string;
  label: string;
  shortLabel?: string;
  match: string[];
  icon: LucideIcon;
};

export const NAV_GROUPS: { label: string; items: NavItem[] }[] = [
  {
    label: "Vận hành",
    items: [
      { href: "/app", label: "Tổng quan", shortLabel: "Tổng quan", match: [], icon: LayoutDashboard },
      {
        href: "/app/properties",
        label: "Nhà & phòng",
        shortLabel: "Phòng",
        match: ["/app/properties", "/app/rooms", "/app/services"],
        icon: Building2,
      },
      { href: "/app/readings", label: "Chốt số", shortLabel: "Chốt số", match: ["/app/readings"], icon: Gauge },
      { href: "/app/invoices", label: "Hóa đơn", shortLabel: "Hóa đơn", match: ["/app/invoices"], icon: Receipt },
      { href: "/app/payments", label: "Tiền vào", match: ["/app/payments"], icon: Wallet },
    ],
  },
  {
    label: "Hồ sơ",
    items: [
      { href: "/app/contracts", label: "Hợp đồng", match: ["/app/contracts"], icon: FileText },
      { href: "/app/renters", label: "Người thuê", match: ["/app/renters"], icon: Users },
    ],
  },
  {
    label: "Hệ thống",
    items: [
      { href: "/app/billing", label: "Gói dịch vụ", match: ["/app/billing"], icon: CreditCard },
      { href: "/app/settings", label: "Cài đặt", match: ["/app/settings"], icon: Settings },
    ],
  },
];

const BOTTOM_ITEMS: NavItem[] = [
  NAV_GROUPS[0].items[0],
  NAV_GROUPS[0].items[1],
  NAV_GROUPS[0].items[2],
  NAV_GROUPS[0].items[3],
];

const MORE_MATCHES = ["/app/payments", "/app/contracts", "/app/renters", "/app/billing", "/app/settings"];

function isItemActive(pathname: string | null, item: NavItem) {
  if (!pathname) return false;
  return pathname === item.href || item.match.some((m) => pathname.startsWith(m));
}

export function NavLinks({ collapsed = false, onNavigate }: { collapsed?: boolean; onNavigate?: () => void }) {
  return <NavList pathname={usePathname()} collapsed={collapsed} onNavigate={onNavigate} />;
}

export function NavLinksFallback({ collapsed = false }: { collapsed?: boolean }) {
  return <NavList pathname={null} collapsed={collapsed} />;
}

function NavList({
  pathname,
  collapsed,
  onNavigate,
}: {
  pathname: string | null;
  collapsed: boolean;
  onNavigate?: () => void;
}) {
  return (
    <nav aria-label="Điều hướng chính" className="flex flex-1 flex-col gap-5 overflow-y-auto px-3 py-3.5">
      {NAV_GROUPS.map((group) => (
        <div key={group.label} className="flex flex-col gap-1">
          {!collapsed ? (
            <p className="px-2.5 pb-1 text-[11px] font-medium text-[#8A83A8]">{group.label}</p>
          ) : null}
          {group.items.map((item) => {
            const Icon = item.icon;
            const active = isItemActive(pathname, item);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onNavigate}
                title={collapsed ? item.label : undefined}
                aria-current={active ? "page" : undefined}
                className={`group flex min-h-10 items-center gap-2.5 rounded-xl px-2.5 text-sm transition-colors ${
                  collapsed ? "justify-center px-0" : ""
                } ${
                  active
                    ? "bg-[#2B244D] font-medium text-white"
                    : "text-[#3E375D] hover:bg-white/80 hover:text-[#1E1B3A]"
                }`}
              >
                <Icon
                  className={`size-[18px] shrink-0 ${
                    active ? "text-[#8DB9FD]" : "text-[#7F78A0] group-hover:text-[#2B244D]"
                  }`}
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                {!collapsed ? <span className="truncate">{item.label}</span> : null}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}

export function MobileBottomNav({ onOpenMore }: { onOpenMore: () => void }) {
  return <BottomBar pathname={usePathname()} onOpenMore={onOpenMore} />;
}

export function MobileBottomNavFallback({ onOpenMore }: { onOpenMore: () => void }) {
  return <BottomBar pathname={null} onOpenMore={onOpenMore} />;
}

function BottomBar({ pathname, onOpenMore }: { pathname: string | null; onOpenMore: () => void }) {
  const moreActive = pathname !== null && MORE_MATCHES.some((m) => pathname.startsWith(m));
  return (
    <nav
      aria-label="Điều hướng nhanh di động"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-[#E4DDF5] bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-sm md:hidden print:hidden"
    >
      <div className="grid h-15 grid-cols-5 items-center px-1">
        {BOTTOM_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = isItemActive(pathname, item);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={`flex min-h-11 flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-medium transition-colors ${
                active ? "text-[#2B244D]" : "text-[#7A7498] active:bg-[#EDE8F8]"
              }`}
            >
              <span
                className={`flex size-7 items-center justify-center rounded-lg transition-colors ${
                  active ? "bg-[#EDE8F8] text-[#2B244D]" : ""
                }`}
              >
                <Icon className="size-[18px]" strokeWidth={active ? 2 : 1.75} aria-hidden="true" />
              </span>
              <span className="truncate">{item.shortLabel ?? item.label}</span>
            </Link>
          );
        })}
        <button
          type="button"
          onClick={onOpenMore}
          className={`flex min-h-11 flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-medium transition-colors ${
            moreActive ? "text-[#2B244D]" : "text-[#7A7498] active:bg-[#EDE8F8]"
          }`}
        >
          <span
            className={`flex size-7 items-center justify-center rounded-lg transition-colors ${
              moreActive ? "bg-[#EDE8F8] text-[#2B244D]" : ""
            }`}
          >
            <Menu className="size-[18px]" strokeWidth={moreActive ? 2 : 1.75} aria-hidden="true" />
          </span>
          <span>Thêm</span>
        </button>
      </div>
    </nav>
  );
}

export function RouteChangeWatcher({ onRouteChange }: { onRouteChange: () => void }) {
  const pathname = usePathname();
  useEffect(() => {
    onRouteChange();
  }, [pathname, onRouteChange]);
  return null;
}
