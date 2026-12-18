import type { Metadata } from "next";
import { logout } from "@/app/actions/auth";
import { TERMS_EFFECTIVE } from "@/lib/legal";
import { AcceptTermsForm } from "./accept-terms-form";

export const metadata: Metadata = { title: "Điều khoản mới · Stayly" };

export default function AcceptTermsPage() {
  return (
    <>
      <h1 className="text-xl font-semibold tracking-[-0.02em] text-[#1E1B3A] sm:text-2xl">Điều khoản và chính sách bảo mật</h1>
      <p className="mt-1.5 text-sm text-[#5E587A]">
        Stayly có Điều khoản sử dụng và Chính sách bảo mật áp dụng từ {TERMS_EFFECTIVE}, theo Luật Bảo vệ dữ liệu cá nhân. Đọc và đồng ý để tiếp tục.
      </p>
      <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-[#4C466B]">
        <li>Bạn chịu trách nhiệm về dữ liệu người thuê mình nhập, và phải được người thuê đồng ý trước khi lưu số CCCD.</li>
        <li>Stayly chỉ xử lý dữ liệu đó để cung cấp dịch vụ cho bạn, không bán hay dùng cho mục đích khác.</li>
        <li>Dữ liệu được lưu trên máy chủ ở Singapore và một số dịch vụ ở nước ngoài, nêu rõ trong chính sách.</li>
      </ul>
      <AcceptTermsForm />
      <form action={logout} className="mt-3 border-t border-[#EDE8F8] pt-3">
        <button type="submit" className="text-sm font-medium text-[#6C668A] hover:text-[#1E1B3A]">
          Không đồng ý, đăng xuất
        </button>
      </form>
    </>
  );
}
