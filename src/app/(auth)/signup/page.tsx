import type { Metadata } from "next";
import Link from "next/link";
import { SignupForm } from "./signup-form";

export const metadata: Metadata = { title: "Đăng ký · Stayly" };

export default function SignupPage() {
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">Dùng thử miễn phí 14 ngày</h1>
      <p className="mt-1 text-sm text-zinc-600">Không cần thẻ thanh toán.</p>
      <SignupForm />
      <p className="mt-6 text-center text-sm text-zinc-600">
        Đã có tài khoản?{" "}
        <Link href="/login" className="font-medium text-emerald-700 hover:underline">
          Đăng nhập
        </Link>
      </p>
    </>
  );
}
