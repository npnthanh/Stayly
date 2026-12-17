import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { adminLogin } from "@/app/actions/admin-auth";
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
    <div className="flex flex-1 flex-col items-center bg-zinc-900 px-4 py-12 sm:py-20">
      <p className="mb-8 text-xl font-semibold tracking-tight text-white">
        Stayly <span className="rounded bg-amber-400 px-1.5 py-0.5 text-sm font-semibold text-zinc-900">Admin</span>
      </p>
      <main className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-sm sm:p-8">
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">Đăng nhập quản trị</h1>
        <p className="mt-1 text-sm text-zinc-600">Dành cho nhân viên Stayly.</p>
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
