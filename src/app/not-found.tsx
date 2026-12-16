import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-3 px-4 py-20 text-center">
      <p className="text-sm font-semibold text-emerald-700">404</p>
      <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">Không tìm thấy trang này</h1>
      <p className="max-w-md text-zinc-600">
        Trang không tồn tại, hoặc thuộc một nhà trọ khác với nhà trọ bạn đang chọn.
      </p>
      <div className="mt-2 flex gap-3">
        <Link href="/app" className="inline-flex h-10 items-center rounded-lg bg-emerald-700 px-4 text-sm font-medium text-white hover:bg-emerald-800">
          Về trang tổng quan
        </Link>
        <Link href="/workspaces" className="inline-flex h-10 items-center rounded-lg border border-zinc-300 px-4 text-sm font-medium text-zinc-800 hover:bg-zinc-50">
          Đổi nhà trọ
        </Link>
      </div>
    </main>
  );
}
