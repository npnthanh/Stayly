# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Người dùng chính:** Chủ trọ cá nhân và hộ gia đình ở Việt Nam quản lý khoảng 5–50 phòng (một hoặc vài dãy/nhà trọ). Họ tự quản lý mọi khâu hằng tháng, vừa dùng **điện thoại** (đi dọc hành lang chốt số điện nước, gửi link hóa đơn qua Zalo, kiểm tra ai đã chuyển khoản) vừa dùng **máy tính/laptop** (lập hợp đồng, xem tổng quan thu chi, cài đặt bảng giá và tài khoản ngân hàng).
- **Người dùng phụ (trong cùng workspace):** Quản lý (`manager`) và nhân viên (`staff`) hỗ trợ chốt số điện nước hoặc thu tiền khi quy mô mở rộng.
- **Người thuê phòng:** Người ở trọ mở trực tiếp link hóa đơn từng kỳ (`/i/<token>`) hoặc link cổng phòng cố định (`/r/<token>`) từ tin nhắn Zalo trên điện thoại để xem chi tiết tiền phòng/điện/nước và quét mã VietQR chuyển khoản — không cần tạo hay nhớ tài khoản.
- **Nhân viên vận hành Stayly:** Quản trị nền tảng ở khu vực tách biệt (`/admin`), theo dõi danh sách chủ trọ, gói cước, thời hạn dùng thử, khóa/mở workspace và nhật ký quản trị mà không xem được dữ liệu cá nhân của người thuê.

## Product Purpose

Stayly thay thế sổ sách, bảng tính thủ công và việc đối chiếu sao kê ngân hàng bằng tay trong quy trình quản lý phòng trọ và thu tiền hằng tháng.

Thành công của sản phẩm là chủ trọ chốt xong chỉ số điện nước trong vài phút trên điện thoại, hệ thống tự tính đúng tiền phòng (kể cả vào/ra giữa tháng và điện bậc thang), người thuê mở link quét VietQR trả tiền ngay không phải hỏi lại, và tiền về tài khoản chủ trọ được tự động đánh dấu đã thu.

## Positioning

- **Tiền chuyển thẳng vào tài khoản chủ trọ — Stayly không giữ tiền:** Mỗi hóa đơn sinh mã VietQR điền sẵn số tiền và mã đối chiếu `STLxxxxxx`; khi kết nối SePay, hệ thống tự khớp chuyển khoản vào hóa đơn (ưu tiên kỳ cũ trước) và gom các khoản thiếu mã/tiền dư sang mục "Tiền vào" để đối chiếu minh bạch.
- **Không bắt người thuê cài app hay lập tài khoản:** Mỗi hợp đồng có 1 link cố định `/r/<token>` và mỗi hóa đơn có link `/i/<token>` (mã 144-bit, `noindex`, `no-referrer`, không lộ SĐT/CCCD/tiền cọc), chủ trọ chỉ việc sao chép tin nhắn mẫu dán vào Zalo.
- **Cách ly dữ liệu từng chủ trọ ở tầng database:** Kiến trúc multi-tenant dùng PostgreSQL Row-Level Security (RLS) kết hợp khóa ngoại ghép `(tenant_id, id)`, mã hóa số CCCD bằng AES-256-GCM và ghi `audit_logs` khi xem CCCD hay thao tác hợp đồng/hóa đơn.

## Operating Context

- **Chu kỳ vận hành hằng tháng:** Cuối tháng đi chốt chỉ số điện/nước bằng điện thoại (thường ngoài hành lang, một tay) → tạo hóa đơn nháp (thủ công hoặc tự động theo ngày chốt qua Vercel Cron) → kiểm tra/điều chỉnh và phát hành → gửi link qua Zalo → theo dõi tiền vào tự động qua SePay hoặc thu tiền mặt → nhắc nợ các phòng quá hạn.
- **Thiết bị sử dụng thực tế:** Phủ rộng từ điện thoại màn hình nhỏ (375px–390px) của cả chủ trọ lẫn người thuê, đến tablet, laptop nhỏ/lớn (1024px–1440px) và màn hình PC rộng (1920px+).
- **Kênh giao tiếp sẵn có:** Zalo là kênh gửi hóa đơn và trao đổi chính giữa chủ trọ với người thuê; app ngân hàng Việt Nam là kênh quét VietQR.

## Capabilities and Constraints

- **Đã hoạt động trên production (`https://stayly.kivon.tech`):**
  - Đăng ký, đăng nhập, chuyển đổi/tạo nhiều workspace (`/login`, `/signup`, `/workspaces`).
  - Quản lý nhà trọ, phòng, bảng giá dịch vụ (tính theo phòng, theo người, theo chỉ số đồng hồ, điện bậc thang) (`/app/properties`, `/app/rooms`, `/app/services`).
  - Quản lý người thuê (mã hóa CCCD AES-256-GCM, chỉ giữ 4 số cuối để tìm/hiển thị), hợp đồng (`HD-<năm>-<số>`, khóa phòng `FOR UPDATE` tránh trùng), người ở cùng, dịch vụ theo hợp đồng (`/app/renters`, `/app/contracts`).
  - Chốt chỉ số điện nước theo kỳ (`/app/readings`), tự khóa chỉ số sau khi hóa đơn đã phát hành.
  - Tạo/tính lại hóa đơn nháp, điều chỉnh cộng/trừ thủ công, phát hành, hủy, ghi nhận thanh toán nhiều lần, tab công nợ quá hạn (`/app/invoices`), tự tạo hóa đơn hằng tháng bằng Vercel Cron (`/api/cron/invoices`, opt-in theo chế độ nháp hoặc phát hành luôn).
  - Cài đặt tài khoản ngân hàng nhận tiền & webhook SePay (`/app/settings`, `/api/webhooks/sepay/[token]`), trang đối chiếu "Tiền vào" (`/app/payments`).
  - Trang hóa đơn công khai VietQR (`/i/[token]`) và cổng cố định cho người thuê theo hợp đồng (`/r/[token]`).
  - Khu vực quản trị Stayly tách biệt hoàn toàn phiên đăng nhập (`/admin`, `/admin/login`, `/admin/workspaces`, `/admin/log`), giới hạn số phòng theo gói cước và khóa/hủy workspace.
- **Chưa triển khai (tuyệt đối không tuyên bố là đã có):**
  - Gửi tin nhắn Zalo OA / ZNS tự động (hiện tại là nút sao chép tin nhắn mẫu kèm link để dán vào Zalo; không ghi sai rằng "tự gửi Zalo").
  - Kết nối Casso / payOS (hiện chỉ hỗ trợ SePay).
  - Mời thành viên vào workspace và quên mật khẩu qua email.
- **Ràng buộc kỹ thuật bắt buộc giữ nguyên:**
  - Next.js 16 App Router với `cacheComponents: true` (mọi phần đọc session/params đặt trong `<Suspense>`), Server Actions, DAL kiểm quyền ở mỗi request, PostgreSQL RLS, và các header bảo mật (`no-referrer`, `noindex`, `no-store`) cho `/i/[token]` và `/r/[token]`.
  - Hỗ trợ in hóa đơn gọn gàng (`@media print` / `print:hidden`).
  - Đơn vị tiền tệ là đồng Việt Nam (VNĐ, lưu số nguyên `bigint`), hiển thị số liệu thẳng hàng (`tabular-nums`).

## Brand Commitments

- **Tên thương hiệu:** Stayly (tên miền `stayly.kivon.tech`).
- **Giọng văn:** Tiếng Việt thực tế, ngắn gọn, dễ hiểu, nói thẳng theo cách chủ trọ dùng hằng ngày; không dùng thuật ngữ kỹ thuật hay ngôn từ quảng cáo phóng đại; nút hành động nêu rõ việc xảy ra.
- **Chuẩn đối chiếu giao diện (Benchmark):** Ngang hàng độ hoàn thiện, sự phẳng mịn và tính thực dụng của **Resident.vn**, **KiotViet**, **LOZIDO**, **TurboTenant**, và độ tinh tế/tiết chế của **Mercury / Linear** — tuyệt đối tránh cảm giác "nhựa / AI làm" (không card bọc card, không gradient trang trí, không màu chói gắt).
- **Bảng màu thương hiệu chốt:** Ba màu chủ đạo do chủ dự án chọn là **Xanh trời `#8DB9FD`**, **Tím oải hương nhạt `#EDE8F8`**, và **Cam đào ấm `#F5B69E`**, neo bằng mực **Chàm đậm `#2B244D` / `#1E1B3A`** để chữ và nút chính luôn đạt độ tương phản cao, ấm áp, tươi sáng nhưng vẫn sạch sẽ và tin cậy.
- **Tài sản thương hiệu hiện có:** Chưa có file logo hay bộ nhận diện cứng từ trước — xây mới logo và hệ thống nhận diện gọn, phẳng, tin cậy cho Stayly.

## Evidence on Hand

- **Bảng giá thật từ mã nguồn** (`src/db/plans.ts`), được phép công khai trên trang chủ:
  - **Miễn phí:** tối đa 5 phòng — `0₫/tháng`
  - **Cơ bản:** tối đa 30 phòng — `99.000₫/tháng` (workspace mới đăng ký mặc định dùng thử gói này)
  - **Chuyên nghiệp:** không giới hạn phòng — `299.000₫/tháng`
  - *(Lưu ý: `znsQuotaMonthly` trong `plans.ts` chưa có tích hợp ZNS hoạt động thực tế nên không quảng cáo tính năng gửi ZNS tự động trên trang chủ.)*
- **Thiếu cần lưu ý (không được bịa đặt):** Chưa có nhận xét khách hàng (testimonial) thật, số lượng khách hàng đang sử dụng thật, logo đối tác hay ảnh chụp khu trọ thực tế. Mọi màn hình minh họa trên trang chủ phải dùng dữ liệu mẫu rõ ràng và không bịa đặt số liệu khách hàng.

## Product Principles

1. **Rõ ràng từng con số tiền bạc:** Số tiền, chỉ số điện nước, công nợ và trạng thái thanh toán luôn dễ quét trong một ánh nhìn, không gây hiểu nhầm.
2. **Làm thật nhanh ngoài thực địa:** Tác vụ lặp lại hằng tháng (chốt số, phát hành hóa đơn, gửi link Zalo, kiểm tra tiền vào) phải trơn tru trên điện thoại một tay cũng như trên màn hình máy tính.
3. **Minh bạch và tôn trọng dữ liệu:** Tiền về thẳng tài khoản chủ trọ; dữ liệu từng chủ trọ cách ly tuyệt đối; trang gửi cho người thuê chỉ hiện đúng thứ họ cần để trả tiền.
4. **Trung thực với sản phẩm:** Chỉ hứa đúng những gì Stayly đang làm tốt, dùng tiếng Việt mộc mạc và rõ việc thay vì lời quảng cáo chung chung.
5. **Tách biệt rạch ròi ba không gian:** Chủ trọ (`/app`), Người thuê (`/i`, `/r`), và Quản trị nền tảng (`/admin`) có trải nghiệm phù hợp mục đích riêng và không lẫn lộn ngữ cảnh.

## Accessibility & Inclusion

- Hỗ trợ đầy đủ dấu tiếng Việt rõ nét, dễ đọc cho cả chủ trọ lớn tuổi (cỡ chữ cơ bản tối thiểu 16px cho nội dung/ô nhập, độ tương phản văn bản tối thiểu WCAG AA 4.5:1).
- Vùng chạm trên điện thoại tối thiểu 44×44px, đặc biệt tại màn hình chốt số điện nước và trang hóa đơn VietQR.
- Điều hướng bàn phím rõ ràng (visible focus ring), nhãn ô nhập liệu và báo lỗi gắn liền từng trường, tôn trọng `prefers-reduced-motion`.
