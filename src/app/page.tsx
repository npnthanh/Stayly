import Link from "next/link";

const features = [
  { title: "Phòng, người thuê, hợp đồng", body: "Quản lý nhiều nhà trọ trong một nơi, biết ngay phòng nào trống, ai sắp hết hợp đồng." },
  { title: "Tính tiền tự động", body: "Nhập số điện nước trên điện thoại, hóa đơn tự tính, kể cả giá bậc thang và tháng vào ở giữa chừng." },
  { title: "Thu tiền qua VietQR", body: "Mỗi hóa đơn có mã QR riêng. Tiền vào tài khoản của bạn, hệ thống tự đánh dấu đã thu." },
  { title: "Nhắc nợ qua Zalo", body: "Gửi hóa đơn và nhắc hạn thanh toán cho người thuê ngay trên Zalo." },
];

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-12 px-6 py-20">
      <header className="flex flex-col gap-4">
        <p className="text-sm font-semibold uppercase tracking-widest text-emerald-700">Stayly</p>
        <h1 className="max-w-2xl text-4xl font-semibold leading-tight tracking-tight text-zinc-900 sm:text-5xl">
          Quản lý phòng trọ và thu tiền, không cần sổ sách.
        </h1>
        <p className="max-w-xl text-lg text-zinc-600">
          Hóa đơn tự tạo mỗi tháng, người thuê quét QR để trả, bạn chỉ cần xem ai đã đóng tiền.
        </p>
        <div className="flex flex-wrap gap-3">
          <Link
            href="/signup"
            className="inline-flex h-11 items-center rounded-lg bg-emerald-700 px-5 font-medium text-white hover:bg-emerald-800"
          >
            Dùng thử miễn phí
          </Link>
          <Link
            href="/login"
            className="inline-flex h-11 items-center rounded-lg border border-zinc-300 px-5 font-medium text-zinc-800 hover:bg-zinc-50"
          >
            Đăng nhập
          </Link>
        </div>
      </header>

      <section className="grid gap-6 sm:grid-cols-2">
        {features.map((f) => (
          <div key={f.title} className="rounded-xl border border-zinc-200 p-6">
            <h2 className="font-semibold text-zinc-900">{f.title}</h2>
            <p className="mt-2 text-zinc-600">{f.body}</p>
          </div>
        ))}
      </section>
    </main>
  );
}
