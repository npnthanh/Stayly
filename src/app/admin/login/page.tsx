import type { Metadata } from "next";
import Image from "next/image";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { adminLogin } from "@/app/actions/admin-auth";
import { BrandLogo } from "@/components/brand";
import { LoginForm } from "@/components/login-form";
import { isPlatformAdmin } from "@/lib/admin/auth";
import { getAdminSession } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "Đăng nhập quản trị · Stayly",
  robots: { index: false, follow: false },
};

/** The admin area's own login: separate from the landlords' /login, with no link to it. */
export default function AdminLoginPage() {
  return (
    <div className="relative flex h-dvh w-full flex-col items-center justify-center overflow-hidden bg-[#1C1736] px-4 py-4 sm:px-6">
      <Image
        src="/images/auth-bg.jpg"
        alt=""
        fill
        priority
        sizes="100vw"
        className="object-cover object-center"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-br from-[#8DB9FD]/22 via-[#EDE8F8]/12 to-[#1E1B3A]/35"
      />

      <div className="relative z-10 flex max-h-full w-full max-w-[440px] flex-col items-center">
        <div className="mb-3.5 inline-flex shrink-0 items-center rounded-full border border-white/85 bg-white/88 px-4 py-1.5 shadow-[0_10px_28px_-10px_rgba(30,27,58,0.32)] backdrop-blur-md">
          <BrandLogo tone="admin" />
        </div>
        <main className="w-full overflow-y-auto rounded-3xl border border-white/85 bg-white/90 p-5 shadow-[0_28px_70px_-16px_rgba(30,27,58,0.44)] backdrop-blur-xl sm:p-6">
          <h1 className="text-xl font-semibold tracking-[-0.02em] text-[#1E1B3A] sm:text-2xl">Đăng nhập quản trị</h1>
          <p className="mt-0.5 text-xs text-[#5E587A] sm:text-sm">Khu vực nội bộ dành cho nhân viên Stayly.</p>
          {/* Both read the request (cookie, ?next=); separate so the form does not wait for the database. */}
          <Suspense>
            <AlreadySignedIn />
          </Suspense>
          <Suspense>
            <LoginForm login={adminLogin} />
          </Suspense>
        </main>
      </div>
    </div>
  );
}

async function AlreadySignedIn() {
  const session = await getAdminSession();
  if (session && (await isPlatformAdmin(session.user.id))) redirect("/admin");
  return null;
}
