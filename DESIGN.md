# Design System — Stayly

Hệ thống thiết kế thống nhất cho toàn bộ Stayly (Landing `/`, Auth, Chủ trọ `/app`, Người thuê `/i` & `/r`, Quản trị `/admin`), kết hợp cấu trúc vận hành chuẩn của **Resident.vn, KiotViet, LOZIDO, TurboTenant** với bảng màu tươi sáng, ấm áp và giàu chiều sâu do chủ dự án chọn.

## 1. Bảng màu thương hiệu chốt (`#8DB9FD` · `#EDE8F8` · `#F5B69E`)
- **Sky Blue (`--brand-sky`):** `#8DB9FD` (và sắc đậm hơn `#4F8CF7` cho icon/thanh tiến độ/liên kết)
- **Soft Lavender (`--brand-lavender`):** `#EDE8F8` (nền phân tầng, nền canvas `#F5F2FC`, nền mục active, viền dịu `#DDD6F3`)
- **Warm Peach (`--brand-peach`):** `#F5B69E` (và sắc ấm `#FDECE4` / `#C25934` cho điểm nhấn thân thiện, nhắc việc, đặt cọc, CTA phụ)
- **Midnight Indigo (`--brand-ink`):** `#2B244D` / `#1E1B3A` (nút hành động chính, chữ tiêu đề, focus ring — tạo độ tương phản WCAG AAA trên nền `#EDE8F8` / `#8DB9FD` / `#F5B69E`)
- **Bề mặt:**
  - `--surface-canvas`: `#F5F2FC` (oải hương siêu nhạt, có sắc ấm và sức sống thay cho xám nhạt)
  - `--surface-panel`: `#FFFFFF` (thẻ/bảng trắng sáng, viền dịu `#E4DDF5`)
  - `--surface-tinted`: `#FAF8FE` (đầu bảng, khu vực phụ)
- **Trạng thái ngữ nghĩa:**
  - Đã thu / Đang hiệu lực: xanh lục trầm (`#059669` / `#ECFDF5`)
  - Đang thuê: xanh trời thương hiệu (`#3B74E8` / `#EEF5FF` / viền `#8DB9FD`)
  - Chờ thu / Đã cọc / Nháp cần chú ý: cam đào ấm (`#C25934` / `#FFF3ED` / viền `#F5B69E`)
  - Quá hạn / Tạm khóa / Lỗi: đỏ san hô rõ nét (`#DC2626` / `#FEF2F2`)
- **Admin (`/admin`):** Sidebar tối **Midnight Indigo `#1C1736`** (đồng bộ họ màu thương hiệu nhưng tách biệt rõ rệt với `/app`), điểm nhấn cam đào `#F5B69E`.

## 2. Typography & Craft
- **Font:** `Geist` (`vietnamese`) + `Geist Mono` cho mã `STL…`, số tài khoản, chỉ số điện nước; toàn bộ số tiền dùng `tabular-nums`.
- **Độ đậm:** `500`–`600` làm chủ đạo, bo góc mềm mại (`rounded-xl` / `rounded-2xl` cho thẻ lớn, `rounded-xl` cho nút & input).
- **Không dùng emoji làm icon** — chỉ dùng `lucide-react` đồng bộ nét `1.75px`.

## 3. Responsive đa màn hình (PC lớn → Laptop nhỏ → Mobile)
- **PC lớn (`≥ 1536px`):** Sidebar `248px` (thu gọn `72px`), vùng làm việc tối đa `1360px`.
- **Laptop (`1024px–1535px`):** Sidebar `228px` (thu gọn `72px`), bảng và thẻ KPI giữ đủ độ thoáng.
- **Tablet (`768px–1023px`):** Topbar gọn + Drawer trượt trái, lưới 2 cột.
- **Mobile (`< 768px`):** Bottom Navigation 5 mục cố định đáy (`safe-area-inset-bottom`), bảng dài chuyển dạng thẻ chạm 1 tay ≥ `44×44px`.
