import { ArrowRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { login } from "@/app/actions/auth";
import { LoginForm } from "@/components/login-form";

export const metadata: Metadata = { title: "Đăng nhập · Stayly" };

export default function LoginPage() {
  return (
    <>
      <h1 className="text-xl font-semibold tracking-[-0.02em] text-[#1E1B3A] sm:text-2xl">Đăng nhập</h1>
      <p className="mt-0.5 text-xs text-[#5E587A] sm:text-sm">Quản lý nhà trọ và hóa đơn của bạn.</p>
      {/* The form reads ?next= from the URL, which is only known at request time. */}
      <Suspense>
        <LoginForm login={login} />
      </Suspense>
      <p className="mt-3 text-right text-sm">
        <Link href="/forgot-password" className="font-medium text-[#1D4FA8] hover:underline">
          Quên mật khẩu?
        </Link>
      </p>
      <div className="mt-4 flex items-center justify-between gap-3 border-t border-[#EDE8F8] pt-4 text-sm">
        <span className="text-[#5E587A]">Chưa có tài khoản?</span>
        <Link
          href="/signup"
          className="group inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#8DB9FD] bg-[#E5F0FF] px-3.5 text-xs font-semibold text-[#1D4FA8] transition-all duration-150 hover:-translate-y-px hover:bg-[#8DB9FD] hover:text-[#1E1B3A] hover:shadow-[0_5px_14px_-6px_rgba(59,116,232,0.55)] active:translate-y-0 active:scale-[0.98]"
        >
          <span>Đăng ký dùng thử</span>
          <ArrowRight className="size-3.5 transition-transform duration-150 group-hover:translate-x-0.5" aria-hidden="true" />
        </Link>
      </div>
    </>
  );
}
