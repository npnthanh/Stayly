import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { findResetLink } from "@/lib/auth/password-reset";
import { NewPasswordForm } from "../../password-forms";

export const metadata: Metadata = {
  title: "Đặt mật khẩu mới · Stayly",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function ResetPasswordPage({ params }: PageProps<"/reset-password/[token]">) {
  return (
    <>
      <h1 className="text-xl font-semibold tracking-[-0.02em] text-[#1E1B3A] sm:text-2xl">Đặt mật khẩu mới</h1>
      <Suspense fallback={<p className="mt-4 text-sm text-[#5E587A]">Đang kiểm tra link…</p>}>
        <ResetPassword params={params} />
      </Suspense>
    </>
  );
}

async function ResetPassword({ params }: { params: Promise<{ token: string }> }) {
  await connection();
  const { token } = await params;
  const link = await findResetLink(token);
  if (!link) {
    return (
      <div className="mt-3 flex flex-col gap-3 text-sm text-[#5E587A]">
        <p>Link này không dùng được: có thể đã hết hạn, đã được dùng, hoặc bị chép thiếu.</p>
        <Link href="/forgot-password" className="font-semibold text-[#1D4FA8] hover:underline">
          Xin link mới
        </Link>
      </div>
    );
  }
  return (
    <>
      <p className="mt-0.5 text-xs text-[#5E587A] sm:text-sm">Tài khoản {link.email}</p>
      <NewPasswordForm token={token} email={link.email} />
    </>
  );
}
