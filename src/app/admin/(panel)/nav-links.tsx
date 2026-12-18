"use client";

import { Building2, ScrollText, ShieldCheck, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";

const LINKS: { href: string; label: string; prefix: string | null; icon: LucideIcon }[] = [
  { href: "/admin", label: "Tổng quan", prefix: null, icon: ShieldCheck },
  { href: "/admin/workspaces", label: "Chủ trọ", prefix: "/admin/workspaces", icon: Building2 },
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
    <nav aria-label="Quản trị hệ thống" className="flex flex-1 flex-col gap-1 px-3 py-3.5">
      {LINKS.map((l) => {
        const Icon = l.icon;
        const active = pathname !== null && (pathname === l.href || (l.prefix !== null && pathname.startsWith(l.prefix)));
        return (
          <Link
            key={l.href}
            href={l.href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={`flex min-h-10 items-center gap-2.5 rounded-xl px-3 text-sm font-medium transition-colors ${
              active ? "bg-white/12 text-white" : "text-[#C5BEE0] hover:bg-white/6 hover:text-white"
            }`}
          >
            <Icon className={`size-[18px] shrink-0 ${active ? "text-[#F5B69E]" : "text-[#8DB9FD]/80"}`} strokeWidth={1.75} aria-hidden="true" />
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
