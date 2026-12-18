import { ArrowRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { SignupForm } from "./signup-form";

export const metadata: Metadata = { title: "Đăng ký · Stayly" };

export default function SignupPage() {
  return (
    <>
      <h1 className="text-xl font-semibold tracking-[-0.02em] text-[#1E1B3A] sm:text-2xl">Dùng thử miễn phí 14 ngày</h1>
      <p className="mt-0.5 text-xs text-[#5E587A] sm:text-sm">Không cần thẻ thanh toán. Tạo nhà trọ ngay sau khi đăng ký.</p>
      <SignupForm />
      <div className="mt-4 flex items-center justify-between gap-3 border-t border-[#EDE8F8] pt-3.5 text-sm">
        <span className="text-[#5E587A]">Đã có tài khoản?</span>
        <Link
          href="/login"
          className="group inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#D8CEF2] bg-[#FAF8FE] px-3.5 text-xs font-semibold text-[#2B244D] transition-all duration-150 hover:-translate-y-px hover:border-[#8DB9FD] hover:bg-[#EEF5FF] hover:text-[#1E1B3A] hover:shadow-[0_4px_12px_-6px_rgba(59,116,232,0.4)] active:translate-y-0 active:scale-[0.98]"
        >
          <span>Đăng nhập</span>
          <ArrowRight className="size-3.5 transition-transform duration-150 group-hover:translate-x-0.5" aria-hidden="true" />
        </Link>
      </div>
    </>
  );
}
