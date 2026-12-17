import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { login } from "@/app/actions/auth";
import { LoginForm } from "@/components/login-form";

export const metadata: Metadata = { title: "Đăng nhập · Stayly" };

export default function LoginPage() {
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">Đăng nhập</h1>
      <p className="mt-1 text-sm text-zinc-600">Quản lý nhà trọ của bạn.</p>
      {/* The form reads ?next= from the URL, which is only known at request time. */}
      <Suspense>
        <LoginForm login={login} />
      </Suspense>
      <p className="mt-6 text-center text-sm text-zinc-600">
        Chưa có tài khoản?{" "}
        <Link href="/signup" className="font-medium text-emerald-700 hover:underline">
          Đăng ký dùng thử
        </Link>
      </p>
    </>
  );
}
