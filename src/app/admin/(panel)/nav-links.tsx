"use client";

import { Building2, CreditCard, ScrollText, ShieldCheck, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";

const LINKS: { href: string; label: string; prefix: string | null; icon: LucideIcon }[] = [
  { href: "/admin", label: "Tổng quan", prefix: null, icon: ShieldCheck },
  { href: "/admin/workspaces", label: "Chủ trọ", prefix: "/admin/workspaces", icon: Building2 },
  { href: "/admin/billing", label: "Thanh toán gói", prefix: "/admin/billing", icon: CreditCard },
  { href: "/admin/log", label: "Nhật ký", prefix: "/admin/log", icon: ScrollText },
];

export function AdminNav({ onNavigate }: { onNavigate?: () => void }) {
  return <NavList pathname={usePathname()} onNavigate={onNavigate} />;
}

export function AdminNavFallback() {
  return <NavList pathname={null} />;
}

function NavList({ pathname, onNavigate }: { pathname: string | null; onNavigate?: () => void }) {
  return (
    <nav aria-label="Quản trị hệ thống" className="flex flex-1 flex-col gap-1 px-3 py-4">
      <p className="mb-1 px-3 text-[11px] font-semibold tracking-wider text-[#8A83A8] uppercase">
        Quản trị nền tảng
      </p>
      {LINKS.map((l) => {
        const Icon = l.icon;
        const active = pathname !== null && (pathname === l.href || (l.prefix !== null && pathname.startsWith(l.prefix)));
        return (
          <Link
            key={l.href}
            href={l.href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={`group flex min-h-10 items-center gap-2.5 rounded-xl px-3 text-sm font-medium transition-all duration-150 ${
              active
                ? "bg-[#2B244D] text-white shadow-[0_6px_16px_-8px_rgba(43,36,77,0.55)]"
                : "text-[#4C466B] hover:bg-[#EDE8F8]/80 hover:text-[#1E1B3A]"
            }`}
          >
            <Icon
              className={`size-[18px] shrink-0 transition-colors ${
                active ? "text-[#F5B69E]" : "text-[#6C668A] group-hover:text-[#3B74E8]"
              }`}
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <span>{l.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

export function AdminRouteWatcher({ onRouteChange }: { onRouteChange: () => void }) {
  const pathname = usePathname();
  useEffect(() => {
    onRouteChange();
  }, [pathname, onRouteChange]);
  return null;
}
