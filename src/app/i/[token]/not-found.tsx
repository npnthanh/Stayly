export default function PublicInvoiceNotFound() {
  return (
    <main className="flex flex-1 items-center justify-center bg-zinc-50 px-4 py-16">
      <div className="max-w-sm text-center">
        <h1 className="text-xl font-semibold text-zinc-900">Không tìm thấy hóa đơn</h1>
        <p className="mt-2 text-zinc-600">Link không đúng hoặc hóa đơn chưa được gửi. Hỏi lại chủ trọ để lấy link mới.</p>
      </div>
    </main>
  );
}
