import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { BrandLogo } from "@/components/brand";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="relative flex h-dvh w-full flex-col items-center justify-center overflow-hidden bg-[#1E1B3A] px-4 py-4 sm:px-6">
      {/* Full-bleed twilight architecture background in #8DB9FD / #EDE8F8 / #F5B69E */}
      <Image
        src="/images/auth-bg.jpg"
        alt=""
        fill
        priority
        sizes="100vw"
        className="object-cover object-center"
      />

      {/* Soft atmospheric scrim so the centered frosted card stays crisp */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-br from-[#8DB9FD]/22 via-[#EDE8F8]/12 to-[#1E1B3A]/32"
      />

      {/* Centered Logo Pill + Frosted Glass Auth Card */}
      <div className="relative z-10 flex max-h-full w-full max-w-[440px] flex-col items-center">
        <Link
          href="/"
          className="mb-3.5 inline-flex shrink-0 items-center rounded-full border border-white/85 bg-white/85 px-3.5 py-1.5 shadow-[0_10px_28px_-10px_rgba(30,27,58,0.32)] backdrop-blur-md transition-all duration-150 hover:-translate-y-px hover:bg-white"
        >
          <BrandLogo />
        </Link>

        <main className="w-full overflow-y-auto rounded-3xl border border-white/85 bg-white/90 p-5 shadow-[0_28px_70px_-16px_rgba(30,27,58,0.44)] backdrop-blur-xl sm:p-6">
          {children}
        </main>
        <nav className="mt-3 flex shrink-0 gap-4 text-xs font-medium text-white/85">
          <Link href="/terms" className="hover:text-white hover:underline">
            Điều khoản sử dụng
          </Link>
          <Link href="/privacy" className="hover:text-white hover:underline">
            Chính sách bảo mật
          </Link>
        </nav>
      </div>
    </div>
  );
}
