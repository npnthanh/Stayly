"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/admin", label: "Tổng quan", prefix: null },
  { href: "/admin/workspaces", label: "Chủ trọ", prefix: "/admin/workspaces" },
  { href: "/admin/log", label: "Nhật ký", prefix: "/admin/log" },
];

/** Highlights the current section; reads the URL, so render it inside <Suspense>. */
export function AdminNav() {
  return <NavList pathname={usePathname()} />;
}

export function AdminNavFallback() {
  return <NavList pathname={null} />;
}

function NavList({ pathname }: { pathname: string | null }) {
  return (
    <nav aria-label="Quản trị" className="flex gap-1">
      {LINKS.map((l) => {
        const active = pathname !== null && (pathname === l.href || (l.prefix !== null && pathname.startsWith(l.prefix)));
        return (
          <Link
            key={l.href}
            href={l.href}
            aria-current={active ? "page" : undefined}
            className={`rounded-md px-3 py-1.5 text-sm font-medium transition ${
              active ? "bg-white/15 text-white" : "text-zinc-300 hover:bg-white/10 hover:text-white"
            }`}
          >
            {l.label}
          </Link>
        );
      })}
    </nav>
  );
}
