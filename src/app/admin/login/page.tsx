import type { Metadata } from "next";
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
    <div className="flex min-h-dvh flex-1 flex-col items-center justify-center bg-[#1C1736] px-4 py-12">
      <div className="mb-8">
        <BrandLogo tone="admin" />
      </div>
      <main className="w-full max-w-sm rounded-2xl border border-white/10 bg-white p-6 sm:p-8">
        <h1 className="text-xl font-semibold tracking-[-0.02em] text-[#1E1B3A] sm:text-2xl">Đăng nhập quản trị</h1>
        <p className="mt-1 text-sm text-[#5E587A]">Khu vực nội bộ dành cho nhân viên Stayly.</p>
        {/* Both read the request (cookie, ?next=); separate so the form does not wait for the database. */}
        <Suspense>
          <AlreadySignedIn />
        </Suspense>
        <Suspense>
          <LoginForm login={adminLogin} />
        </Suspense>
      </main>
    </div>
  );
}

async function AlreadySignedIn() {
  const session = await getAdminSession();
  if (session && (await isPlatformAdmin(session.user.id))) redirect("/admin");
  return null;
}
