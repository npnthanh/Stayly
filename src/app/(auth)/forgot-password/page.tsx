import type { Metadata } from "next";
import Link from "next/link";
import { ForgotPasswordForm } from "../password-forms";

export const metadata: Metadata = { title: "Quên mật khẩu · Stayly" };

export default function ForgotPasswordPage() {
  return (
    <>
      <h1 className="text-xl font-semibold tracking-[-0.02em] text-[#1E1B3A] sm:text-2xl">Quên mật khẩu</h1>
      <p className="mt-0.5 text-xs text-[#5E587A] sm:text-sm">Nhập email đăng ký, Stayly sẽ gửi link để bạn đặt mật khẩu mới.</p>
      <ForgotPasswordForm />
      <p className="mt-4 border-t border-[#EDE8F8] pt-3.5 text-sm">
        <Link href="/login" className="font-semibold text-[#1D4FA8] hover:underline">
          ← Quay lại đăng nhập
        </Link>
      </p>
    </>
  );
}
