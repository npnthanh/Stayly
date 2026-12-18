"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/app", label: "Tổng quan", match: [] as string[] },
  { href: "/app/properties", label: "Nhà & phòng", match: ["/app/properties", "/app/rooms", "/app/services"] },
  { href: "/app/readings", label: "Chốt số", match: ["/app/readings"] },
  { href: "/app/invoices", label: "Hóa đơn", match: ["/app/invoices"] },
  { href: "/app/payments", label: "Tiền vào", match: ["/app/payments"] },
  { href: "/app/contracts", label: "Hợp đồng", match: ["/app/contracts"] },
  { href: "/app/renters", label: "Người thuê", match: ["/app/renters"] },
];

/** Highlights the current section; reads the URL, so render it inside <Suspense>. */
export function NavLinks() {
  return <NavList pathname={usePathname()} />;
}

/** Same links without highlighting, shown until the URL is known. */
export function NavLinksFallback() {
  return <NavList pathname={null} />;
}

function NavList({ pathname }: { pathname: string | null }) {
  return (
    <nav aria-label="Chính" className="flex gap-1">
      {LINKS.map((l) => {
        const active =
          pathname !== null && (pathname === l.href || l.match.some((m) => pathname.startsWith(m)));
        return (
          <Link
            key={l.href}
            href={l.href}
            aria-current={active ? "page" : undefined}
            className={`rounded-md px-3 py-1.5 text-sm font-medium transition ${
              active ? "bg-emerald-50 text-emerald-800" : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900"
            }`}
          >
            {l.label}
          </Link>
        );
      })}
    </nav>
  );
}
