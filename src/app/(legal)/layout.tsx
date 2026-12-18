import Link from "next/link";
import type { ReactNode } from "react";
import { BrandLogo } from "@/components/brand";

export default function LegalLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-[#FAF8FE]">
      <header className="border-b border-[#EDE8F8] bg-white">
        <div className="mx-auto flex w-full max-w-3xl items-center justify-between px-4 py-4 sm:px-6">
          <Link href="/" aria-label="Stayly">
            <BrandLogo />
          </Link>
          <nav className="flex gap-4 text-sm font-medium text-[#5E587A]">
            <Link href="/terms" className="hover:text-[#1E1B3A]">
              Điều khoản
            </Link>
            <Link href="/privacy" className="hover:text-[#1E1B3A]">
              Bảo mật
            </Link>
          </nav>
        </div>
      </header>
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-10 sm:px-6">
        <article className="legal rounded-2xl border border-[#EDE8F8] bg-white p-6 text-[15px] leading-7 text-[#3A3456] sm:p-10">{children}</article>
      </main>
    </div>
  );
}
