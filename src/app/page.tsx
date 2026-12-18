import {
  ArrowRight,
  Building2,
  Check,
  FileText,
  Gauge,
  Link2,
  QrCode,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import Link from "next/link";
import { BrandLogo } from "@/components/brand";
import { PLANS } from "@/db/plans";
import { formatVnd } from "@/lib/money";

const WORKFLOW_STEPS = [
  {
    step: "Bước 1",
    title: "Chốt số điện nước ngay ngoài hành lang",
    body: "Mở điện thoại nhập chỉ số mới cho từng phòng. Hệ thống tự lấy số kỳ trước, tính mức tiêu thụ và tự khóa chỉ số sau khi phát hành hóa đơn.",
    icon: Gauge,
    tint: "bg-[#8DB9FD]/30 text-[#2557B7]",
  },
  {
    step: "Bước 2",
    title: "Tự tính tiền phòng và gửi link VietQR",
    body: "Tính đủ tiền phòng (kể cả vào ở hoặc trả phòng giữa tháng), điện bậc thang và dịch vụ riêng. Sao chép tin nhắn mẫu kèm link dán vào Zalo.",
    icon: QrCode,
    tint: "bg-[#EDE8F8] text-[#2B244D]",
  },
  {
    step: "Bước 3",
    title: "Tiền về tài khoản bạn, SePay tự gạch nợ",
    body: "Người thuê quét QR trả thẳng vào ngân hàng của chủ trọ. SePay đối chiếu mã STL và tự đánh dấu đã thu, khoản thiếu mã gom về mục Tiền vào.",
    icon: Wallet,
    tint: "bg-[#F5B69E]/45 text-[#9C3F1E]",
  },
];

const FEATURES = [
  {
    icon: Building2,
    tint: "bg-[#8DB9FD]/25 text-[#2557B7]",
    title: "Nhiều nhà trọ trong một nơi",
    body: "Quản lý sơ đồ phòng theo trạng thái đang thuê, trống, đã cọc và bảng giá dịch vụ riêng cho từng dãy trọ.",
  },
  {
    icon: Link2,
    tint: "bg-[#EDE8F8] text-[#2B244D]",
    title: "Cổng người thuê không cần cài app",
    body: "Mỗi hợp đồng có 1 link cố định (/r/) để xem mọi hóa đơn đã phát hành, tổng còn nợ và lịch sử đã trả.",
  },
  {
    icon: Gauge,
    tint: "bg-[#F5B69E]/40 text-[#9C3F1E]",
    title: "Tự tạo hóa đơn theo ngày chốt",
    body: "Bật chế độ tự động mỗi tháng: tạo nháp để bạn kiểm tra hoặc phát hành ngay khi phòng đã có đủ chỉ số.",
  },
  {
    icon: FileText,
    tint: "bg-[#EEF5FF] text-[#3B74E8]",
    title: "Hợp đồng rõ ràng, chống trùng phòng",
    body: "Đánh số hợp đồng theo từng chủ trọ, lưu người ở cùng, dịch vụ theo hợp đồng và tự cập nhật trạng thái phòng.",
  },
  {
    icon: ShieldCheck,
    tint: "bg-[#EDE8F8] text-[#2B244D]",
    title: "Cách ly dữ liệu & mã hóa CCCD",
    body: "Mỗi chủ trọ tách biệt ở tầng cơ sở dữ liệu (RLS), mã hóa số CCCD bằng AES-256-GCM và ghi nhật ký thao tác.",
  },
  {
    icon: Wallet,
    tint: "bg-[#F5B69E]/40 text-[#9C3F1E]",
    title: "Stayly không giữ tiền hộ",
    body: "Người thuê chuyển thẳng vào số tài khoản của bạn. Theo dõi thu từng phần, tiền mặt và danh sách công nợ quá hạn.",
  },
];

const PLAN_HIGHLIGHTS: Record<string, string[]> = {
  free: [
    "Tối đa 5 phòng đang quản lý",
    "Chốt số điện nước & tính tiền bậc thang",
    "Hóa đơn công khai VietQR & cổng người thuê /r/",
  ],
  starter: [
    "Tối đa 30 phòng, phù hợp chủ trọ cá nhân",
    "Tự động tạo hóa đơn hằng tháng theo ngày chốt",
    "Kết nối SePay tự động gạch nợ chuyển khoản",
    "Quản lý công nợ, thu nhiều đợt và nhật ký thao tác",
  ],
  pro: [
    "Không giới hạn số lượng phòng & nhà trọ",
    "Phân quyền Chủ trọ, Quản lý và Nhân viên chốt số",
    "Đầy đủ tự động hóa đơn & gạch nợ SePay",
    "Cách ly dữ liệu riêng biệt & mã hóa CCCD",
  ],
};

export default function Home() {
  return (
    <div className="flex flex-1 flex-col bg-white text-[#1E1B3A]">
      {/* Sticky Top Navigation */}
      <header className="sticky top-0 z-30 border-b border-[#E4DDF5]/80 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Link href="/" className="flex items-center">
            <BrandLogo />
          </Link>
          <nav aria-label="Điều hướng trang chủ" className="hidden items-center gap-7 text-sm font-medium text-[#4C466B] md:flex">
            <a href="#quy-trinh" className="transition-colors hover:text-[#1E1B3A]">
              Quy trình
            </a>
            <a href="#tinh-nang" className="transition-colors hover:text-[#1E1B3A]">
              Tính năng
            </a>
            <a href="#bang-gia" className="transition-colors hover:text-[#1E1B3A]">
              Bảng giá
            </a>
          </nav>
          <div className="flex items-center gap-2">
            <Link
              href="/login"
              className="inline-flex h-10 items-center rounded-xl px-3.5 text-sm font-medium text-[#2B244D] transition-all duration-150 hover:bg-[#EDE8F8] active:scale-[0.98]"
            >
              Đăng nhập
            </Link>
            <Link
              href="/signup"
              className="inline-flex h-10 items-center rounded-xl bg-[#2B244D] px-4 text-sm font-medium text-white shadow-[0_1px_2px_rgba(30,27,58,0.14)] transition-all duration-150 hover:-translate-y-px hover:bg-[#1E173B] hover:shadow-[0_6px_16px_-6px_rgba(43,36,77,0.5)] active:translate-y-0 active:scale-[0.98]"
            >
              Dùng thử miễn phí
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Section */}
        <section className="stayly-atmosphere border-b border-[#E4DDF5]">
          <div className="mx-auto grid w-full max-w-6xl grid-cols-1 items-center gap-10 px-4 py-14 sm:px-6 sm:py-20 lg:grid-cols-12 lg:gap-12 lg:px-8 lg:py-24">
            <div className="lg:col-span-6">
              <h1 className="text-3xl font-semibold leading-[1.14] tracking-[-0.03em] text-[#1E1B3A] sm:text-5xl">
                Quản lý phòng trọ và thu tiền VietQR, không còn sổ sách.
              </h1>
              <p className="mt-5 max-w-xl text-base leading-relaxed text-[#4C466B] sm:text-lg">
                Chốt số điện nước ngay trên điện thoại, hóa đơn tự tính từng khoản và gửi link qua Zalo. Tiền chuyển thẳng vào tài khoản của bạn, SePay tự đánh dấu đã thu.
              </p>
              <div className="mt-7 flex flex-wrap items-center gap-3">
                <Link
                  href="/signup"
                  className="group inline-flex h-12 items-center gap-2 rounded-xl bg-[#2B244D] px-6 text-sm font-medium text-white shadow-[0_2px_6px_rgba(30,27,58,0.16)] transition-all duration-150 hover:-translate-y-px hover:bg-[#1E173B] hover:shadow-[0_10px_22px_-8px_rgba(43,36,77,0.55)] active:translate-y-0 active:scale-[0.98]"
                >
                  <span>Bắt đầu dùng thử 14 ngày</span>
                  <ArrowRight className="size-4 text-[#8DB9FD] transition-transform duration-150 group-hover:translate-x-0.5" aria-hidden="true" />
                </Link>
                <Link
                  href="/login"
                  className="inline-flex h-12 items-center rounded-xl border border-[#D3C8EE] bg-white px-5 text-sm font-medium text-[#2B244D] transition-all duration-150 hover:-translate-y-px hover:border-[#8DB9FD] hover:bg-[#EEF5FF] hover:shadow-[0_6px_16px_-8px_rgba(59,116,232,0.4)] active:translate-y-0 active:scale-[0.98]"
                >
                  Đăng nhập
                </Link>
              </div>
              <ul className="mt-7 flex flex-wrap gap-x-5 gap-y-2 text-sm text-[#4C466B]">
                <li className="inline-flex items-center gap-1.5">
                  <Check className="size-4 text-[#3B74E8]" strokeWidth={2.25} aria-hidden="true" />
                  Miễn phí tới 5 phòng
                </li>
                <li className="inline-flex items-center gap-1.5">
                  <Check className="size-4 text-[#3B74E8]" strokeWidth={2.25} aria-hidden="true" />
                  Tiền về thẳng STK chủ trọ
                </li>
                <li className="inline-flex items-center gap-1.5">
                  <Check className="size-4 text-[#3B74E8]" strokeWidth={2.25} aria-hidden="true" />
                  Người thuê không cần cài app
                </li>
              </ul>
            </div>

            {/* Product Snapshot (explicitly labeled sample data) */}
            <div className="lg:col-span-6">
              <div className="overflow-hidden rounded-2xl border border-[#DDD6F3] bg-white">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EDE8F8] bg-[#FAF8FE] px-5 py-3.5">
                  <div>
                    <p className="text-sm font-semibold text-[#1E1B3A]">Nhà trọ An Bình · Kỳ 12/2026</p>
                    <p className="text-xs text-[#6C668A]">Dữ liệu minh họa · SePay tự động gạch nợ đang bật</p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EEF5FF] px-2.5 py-1 text-xs font-medium text-[#2557B7]">
                    <span className="size-1.5 rounded-full bg-[#3B74E8]" aria-hidden="true" />
                    16/18 phòng thuê
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3 border-b border-[#EDE8F8] p-5">
                  <div className="rounded-xl border border-[#D4E4FE] bg-[#F5F9FF] p-3.5">
                    <p className="text-xs font-medium text-[#5E587A]">Đã thu kỳ 12</p>
                    <p className="mt-1 text-xl font-semibold tabular-nums text-[#1E1B3A]">52.400.000₫</p>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white" aria-hidden="true">
                      <div className="h-full w-[82%] rounded-full bg-[#3B74E8]" />
                    </div>
                  </div>
                  <div className="rounded-xl border border-[#F5D2C4] bg-[#FFF5F0] p-3.5">
                    <p className="text-xs font-medium text-[#5E587A]">Còn nợ chưa thu</p>
                    <p className="mt-1 text-xl font-semibold tabular-nums text-[#9C3F1E]">11.850.000₫</p>
                    <p className="mt-2 text-xs text-[#7A5447]">3 hóa đơn · 1 quá hạn</p>
                  </div>
                </div>

                <ul className="divide-y divide-[#F0ECFA] text-sm">
                  <li className="flex items-center justify-between gap-3 px-5 py-3.5">
                    <div className="min-w-0">
                      <p className="font-medium text-[#1E1B3A]">Phòng 204 · Nguyễn Văn An</p>
                      <p className="mt-0.5 font-mono text-xs text-[#6C668A]">STL84K2M9 · Hạn 05/12/2026</p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="font-semibold tabular-nums text-[#1E1B3A]">4.250.000₫</p>
                      <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2 py-0.5 text-[11px] font-medium text-red-700">
                        <span className="size-1.5 rounded-full bg-red-600" aria-hidden="true" />
                        Quá hạn
                      </span>
                    </div>
                  </li>
                  <li className="flex items-center justify-between gap-3 px-5 py-3.5">
                    <div className="min-w-0">
                      <p className="font-medium text-[#1E1B3A]">Phòng 201 · Lê Hoàng Nam</p>
                      <p className="mt-0.5 font-mono text-xs text-[#6C668A]">STL55W7N3 · SePay khớp 08:14</p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="font-semibold tabular-nums text-[#1E1B3A]">4.120.000₫</p>
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-800">
                        <span className="size-1.5 rounded-full bg-emerald-600" aria-hidden="true" />
                        Đã thu đủ
                      </span>
                    </div>
                  </li>
                  <li className="flex items-center justify-between gap-3 px-5 py-3.5">
                    <div className="min-w-0">
                      <p className="font-medium text-[#1E1B3A]">Phòng 102 · Võ Thu Hà</p>
                      <p className="mt-0.5 font-mono text-xs text-[#6C668A]">STL74B6K1 · SePay khớp 01/12</p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="font-semibold tabular-nums text-[#1E1B3A]">3.410.000₫</p>
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-800">
                        <span className="size-1.5 rounded-full bg-emerald-600" aria-hidden="true" />
                        Đã thu đủ
                      </span>
                    </div>
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* Workflow Section */}
        <section id="quy-trinh" className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
          <div className="max-w-2xl">
            <h2 className="text-2xl font-semibold tracking-[-0.02em] text-[#1E1B3A] sm:text-3xl">
              Ba bước gọn gàng mỗi cuối tháng
            </h2>
            <p className="mt-2 text-base text-[#5E587A]">
              Thiết kế đúng theo nhịp vận hành thực tế của chủ trọ quản lý từ 5 đến 50 phòng trên cả điện thoại lẫn máy tính.
            </p>
          </div>
          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {WORKFLOW_STEPS.map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.step} className="rounded-2xl border border-[#E4DDF5] bg-[#FAF8FE] p-6">
                  <div className="flex items-center justify-between">
                    <span className={`flex size-11 items-center justify-center rounded-xl ${item.tint}`} aria-hidden="true">
                      <Icon className="size-5" strokeWidth={1.75} />
                    </span>
                    <span className="text-xs font-semibold text-[#6C668A]">{item.step}</span>
                  </div>
                  <h3 className="mt-5 text-base font-semibold text-[#1E1B3A]">{item.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#5E587A]">{item.body}</p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Features Section */}
        <section id="tinh-nang" className="border-y border-[#EDE8F8] bg-[#F5F2FC]/65">
          <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
            <div className="max-w-2xl">
              <h2 className="text-2xl font-semibold tracking-[-0.02em] text-[#1E1B3A] sm:text-3xl">
                Đủ những gì chủ trọ thực sự cần mỗi ngày
              </h2>
              <p className="mt-2 text-base text-[#5E587A]">
                Không rối rắm tính năng thừa — tập trung vào chốt số nhanh, hóa đơn chuẩn và dòng tiền minh bạch.
              </p>
            </div>
            <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map((f) => {
                const Icon = f.icon;
                return (
                  <div key={f.title} className="rounded-2xl border border-[#E4DDF5] bg-white p-6">
                    <span className={`inline-flex size-10 items-center justify-center rounded-xl ${f.tint}`} aria-hidden="true">
                      <Icon className="size-5" strokeWidth={1.75} />
                    </span>
                    <h3 className="mt-4 text-base font-semibold text-[#1E1B3A]">{f.title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-[#5E587A]">{f.body}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Pricing Section (real prices from src/db/plans.ts) */}
        <section id="bang-gia" className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
          <div className="max-w-2xl">
            <h2 className="text-2xl font-semibold tracking-[-0.02em] text-[#1E1B3A] sm:text-3xl">
              Bảng giá minh bạch theo quy mô phòng
            </h2>
            <p className="mt-2 text-base text-[#5E587A]">
              Tài khoản mới được dùng thử miễn phí 14 ngày gói Cơ bản. Không thu phí phần trăm trên tiền phòng của bạn.
            </p>
          </div>
          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {PLANS.map((plan) => {
              const popular = plan.code === "starter";
              const items = PLAN_HIGHLIGHTS[plan.code] ?? [];
              return (
                <div
                  key={plan.code}
                  className={`flex flex-col justify-between rounded-2xl border p-6 ${
                    popular
                      ? "border-[#8DB9FD] bg-[#F5F9FF]"
                      : "border-[#E4DDF5] bg-white"
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-base font-semibold text-[#1E1B3A]">{plan.name}</h3>
                      {popular ? (
                        <span className="rounded-full bg-[#F5B69E] px-2.5 py-0.5 text-xs font-semibold text-[#1E1B3A]">
                          Phổ biến
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-4 flex items-baseline gap-1">
                      <span className="text-3xl font-semibold tracking-tight tabular-nums text-[#1E1B3A]">
                        {formatVnd(plan.priceMonthly)}
                      </span>
                      <span className="text-sm text-[#6C668A]">/tháng</span>
                    </p>
                    <p className="mt-1 text-xs font-medium text-[#5E587A]">
                      {plan.maxRooms === null ? "Không giới hạn số phòng" : `Tối đa ${plan.maxRooms} phòng`}
                    </p>
                    <ul className="mt-6 space-y-2.5 text-sm text-[#4C466B]">
                      {items.map((text) => (
                        <li key={text} className="flex items-start gap-2">
                          <Check className="mt-0.5 size-4 shrink-0 text-[#3B74E8]" strokeWidth={2.25} aria-hidden="true" />
                          <span>{text}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <Link
                    href="/signup"
                    className={`mt-8 inline-flex h-11 w-full items-center justify-center rounded-xl text-sm font-medium transition-all duration-150 hover:-translate-y-px active:translate-y-0 active:scale-[0.98] ${
                      popular
                        ? "bg-[#2B244D] text-white shadow-[0_2px_6px_rgba(30,27,58,0.16)] hover:bg-[#1E173B] hover:shadow-[0_8px_18px_-6px_rgba(43,36,77,0.5)]"
                        : "border border-[#D8CEF2] bg-white text-[#2B244D] hover:border-[#8DB9FD] hover:bg-[#EEF5FF] hover:shadow-[0_4px_12px_-6px_rgba(59,116,232,0.35)]"
                    }`}
                  >
                    {plan.priceMonthly === 0 ? "Bắt đầu miễn phí" : "Dùng thử 14 ngày"}
                  </Link>
                </div>
              );
            })}
          </div>
        </section>

        {/* Closing CTA */}
        <section className="mx-auto w-full max-w-6xl px-4 pb-16 sm:px-6 lg:px-8 lg:pb-24">
          <div className="stayly-atmosphere flex flex-col items-start justify-between gap-6 rounded-2xl border border-[#DDD6F3] px-6 py-10 sm:flex-row sm:items-center sm:px-10">
            <div className="max-w-xl">
              <h2 className="text-xl font-semibold tracking-[-0.02em] text-[#1E1B3A] sm:text-2xl">
                Sẵn sàng bỏ sổ ghi tiền phòng?
              </h2>
              <p className="mt-1.5 text-sm text-[#4C466B] sm:text-base">
                Tạo khu trọ đầu tiên và thử xuất hóa đơn VietQR chỉ trong vài phút.
              </p>
            </div>
            <Link
              href="/signup"
              className="group inline-flex h-12 shrink-0 items-center gap-2 rounded-xl bg-[#2B244D] px-6 text-sm font-medium text-white shadow-[0_2px_6px_rgba(30,27,58,0.16)] transition-all duration-150 hover:-translate-y-px hover:bg-[#1E173B] hover:shadow-[0_10px_22px_-8px_rgba(43,36,77,0.55)] active:translate-y-0 active:scale-[0.98]"
            >
              <span>Tạo tài khoản miễn phí</span>
              <ArrowRight className="size-4 text-[#8DB9FD] transition-transform duration-150 group-hover:translate-x-0.5" aria-hidden="true" />
            </Link>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#EDE8F8] bg-[#FAF8FE]">
        <div className="mx-auto flex w-full max-w-6xl flex-col items-center justify-between gap-4 px-4 py-8 text-sm text-[#6C668A] sm:flex-row sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <BrandLogo />
            <span className="text-xs">· Quản lý phòng trọ và thu tiền tự động</span>
          </div>
          <div className="flex items-center gap-5 text-xs font-medium">
            <Link href="/login" className="hover:text-[#1E1B3A]">
              Đăng nhập
            </Link>
            <Link href="/signup" className="hover:text-[#1E1B3A]">
              Đăng ký dùng thử
            </Link>
            <Link href="/terms" className="hover:text-[#1E1B3A]">
              Điều khoản
            </Link>
            <Link href="/privacy" className="hover:text-[#1E1B3A]">
              Bảo mật
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
