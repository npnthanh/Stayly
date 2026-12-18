import Link from "next/link";

export default function NotFound() {
  return (
    <main className="stayly-atmosphere flex min-h-dvh flex-1 flex-col items-center justify-center gap-3 px-4 py-20 text-center">
      <p className="rounded-full bg-white/90 px-3 py-1 text-xs font-semibold text-[#3B74E8] ring-1 ring-[#8DB9FD]/60">404</p>
      <h1 className="text-2xl font-semibold tracking-tight text-[#1E1B3A]">Không tìm thấy trang này</h1>
      <p className="max-w-md text-sm text-[#4C466B]">
        Trang không tồn tại, hoặc thuộc một nhà trọ khác với nhà trọ bạn đang chọn.
      </p>
      <div className="mt-3 flex flex-wrap justify-center gap-3">
        <Link
          href="/app"
          className="inline-flex h-10 items-center rounded-xl bg-[#2B244D] px-4 text-sm font-medium text-white transition-colors hover:bg-[#1F193B]"
        >
          Về trang tổng quan
        </Link>
        <Link
          href="/workspaces"
          className="inline-flex h-10 items-center rounded-xl border border-[#DDD6F3] bg-white px-4 text-sm font-medium text-[#2B244D] transition-colors hover:border-[#8DB9FD] hover:bg-[#F5F9FF]"
        >
          Đổi nhà trọ
        </Link>
      </div>
    </main>
  );
}
