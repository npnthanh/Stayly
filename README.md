# Stayly

SaaS quản lý phòng trọ và thu tiền tự động cho nhiều chủ trọ.

Stack: Next.js 16 (App Router), TypeScript, PostgreSQL với Row-Level Security, Drizzle ORM, Tailwind CSS.

## Cài đặt lần đầu

Cần Node 22 trở lên và PostgreSQL 15 trở lên.

1. Tạo database và hai role (chạy bằng superuser `postgres`, tự đặt mật khẩu):

   ```bash
   psql -U postgres -h localhost \
     -v owner_password='mat-khau-owner' -v app_password='mat-khau-app' \
     -f db/init.sql
   ```

   Trên Windows, psql nằm ở `C:\Program Files\PostgreSQL\18\bin\psql.exe`.

2. Tạo file `.env` từ `.env.example` và điền hai mật khẩu vừa đặt. Để lưu được số CCCD, chạy `npm run gen:key` và dán kết quả vào `DATA_ENCRYPTION_KEY` (xem mục "Người thuê và hợp đồng").

3. Cài package, tạo bảng, nạp dữ liệu mẫu, kiểm tra cách ly dữ liệu:

   ```bash
   npm install
   npm run db:migrate
   npm run db:seed
   npm run db:verify-rls
   npm run dev
   ```

   Mở http://localhost:3000, kiểm tra DB ở http://localhost:3000/api/health.
   Tài khoản demo: `demo@stayly.local` / `stayly-demo`.

## Lệnh

| Lệnh | Việc |
|---|---|
| `npm run dev` | Chạy app |
| `npm test` | Unit test (tính tiền, mã thanh toán) |
| `npm run typecheck` | Kiểm tra kiểu |
| `npm run db:generate` | Sinh migration sau khi sửa `src/db/schema` |
| `npm run db:migrate` | Áp migration (role owner) |
| `npm run db:seed` | Dữ liệu mẫu: workspace `demo`, 6 phòng, 1 hợp đồng |
| `npm run db:verify-rls` | Thử đọc/ghi chéo giữa hai tenant trên DB thật |
| `npm run db:studio` | Drizzle Studio |
| `npm run gen:key` | Sinh khóa mã hóa CCCD cho `DATA_ENCRYPTION_KEY` |

## Cách cách ly dữ liệu giữa các chủ trọ

Mỗi chủ trọ là một **tenant** (workspace). Mọi bảng nghiệp vụ có cột `tenant_id`.

- **Hai role Postgres.** `stayly_owner` sở hữu bảng, chạy migration và job hệ thống. `stayly_app` là role web app dùng: không sở hữu bảng, không có `BYPASSRLS`, nên mọi truy vấn đều bị lọc bởi RLS.
- **RLS policy** trên từng bảng: chỉ thấy và ghi được dòng có `tenant_id = current_setting('app.tenant_id')`.
- **`withTenant()`** ([src/db/client.ts](src/db/client.ts)) mở transaction và đặt `app.tenant_id` bằng `set_config(..., true)`. Giá trị tự mất khi transaction kết thúc, nên không lọt sang request khác dùng chung connection.
- **Khóa ngoại ghép `(tenant_id, id)`.** Postgres kiểm tra khóa ngoại mà bỏ qua RLS. Vì vậy mọi tham chiếu giữa các bảng nghiệp vụ đều gồm cả `tenant_id`, nên tenant A không thể gắn phòng của mình vào nhà của tenant B dù đoán được id.

Trong code app:

```ts
import { withTenant, schema } from "@/db";

const rooms = await withTenant({ tenantId, userId }, (tx) =>
  tx.select().from(schema.rooms),
);
```

`adminDb` bỏ qua RLS. Chỉ dùng nó cho việc vốn dĩ liên quan nhiều tenant: đăng ký, đăng nhập, định tuyến webhook ngân hàng, trang hóa đơn công khai tra theo token, cron chạy cho mọi tenant, thu tiền gói Stayly.

Role app chỉ được `UPDATE` cột `name`, `settings`, `updated_at` của `tenants` (migration 0008): workspace không tự đổi được gói, trạng thái hay hạn dùng của mình.

## Đăng nhập và workspace

- Mật khẩu băm bằng scrypt ([src/lib/auth/password.ts](src/lib/auth/password.ts)).
- Phiên đăng nhập lưu trong bảng `sessions`: cookie `stayly_session` (httpOnly) giữ token ngẫu nhiên, DB chỉ lưu SHA-256 của token. Hạn 30 ngày.
- Workspace đang chọn nằm trong phiên (`active_tenant_id`). Mỗi request kiểm tra lại quyền thành viên, nên xóa ai khỏi workspace có hiệu lực ngay.
- Sai mật khẩu 5 lần trong 15 phút thì khóa đăng nhập email đó.
- `src/proxy.ts` chỉ chặn sớm khi không có cookie; kiểm tra thật nằm ở [src/lib/auth/dal.ts](src/lib/auth/dal.ts).

Trong trang và action, lấy dữ liệu qua DAL:

```ts
import { requireWorkspace, tenantQuery } from "@/lib/auth/dal";

const { session, workspace } = await requireWorkspace(); // tự chuyển hướng nếu chưa đăng nhập
const rooms = await tenantQuery((tx) => tx.select().from(schema.rooms));
```

Trang nào đọc phiên phải đặt phần đó trong `<Suspense>` (yêu cầu của Cache Components).

### Quên mật khẩu

`/forgot-password` gửi link `/reset-password/<mã>` qua email (Resend, biến `RESEND_API_KEY` và `EMAIL_FROM`). Mã 32 byte ngẫu nhiên, DB (`password_resets`, chỉ admin connection đọc được) chỉ giữ SHA-256; link dùng một lần trong 60 phút. Đặt mật khẩu mới thì mọi link còn lại bị vô hiệu, mọi phiên (cả `/app` lẫn `/admin`) bị đăng xuất, khóa do nhập sai được gỡ, và có email báo đã đổi mật khẩu.

Không lộ email nào có tài khoản: luôn cùng một câu trả lời và mỗi yêu cầu kéo dài ít nhất 1,5 giây. Giới hạn 3 link mỗi email và 10 yêu cầu mỗi IP trong một giờ. Không có `RESEND_API_KEY` thì khi chạy local, email chỉ in ra log; trên production thì ghi lỗi.

## Người thuê và hợp đồng

- Tạo hợp đồng cho phòng trống hoặc đã cọc: phòng bị khóa (`FOR UPDATE`) trong lúc tạo, nên hai người bấm cùng lúc không tạo được hai hợp đồng. Phòng tự chuyển sang "Đang thuê"; kết thúc hợp đồng thì phòng về "Trống".
- Mã hợp đồng `HD-<năm>-<số>`, đánh số riêng cho từng chủ trọ.
- Dịch vụ áp dụng cho từng hợp đồng, có thể đặt số lượng (xe) và giá riêng.
- **Số CCCD** mã hóa AES-256-GCM bằng `DATA_ENCRYPTION_KEY` ([src/lib/crypto.ts](src/lib/crypto.ts)). DB chỉ giữ chuỗi mã hóa và 4 số cuối để hiển thị, tìm kiếm. Xem số đầy đủ chỉ dành cho chủ và quản lý, và mỗi lần xem được ghi vào `audit_logs` (Nghị định 13/2023).
- **Sao lưu khóa này cùng với backup DB.** Mất khóa thì không đọc lại được số CCCD đã lưu. Không có khóa thì app vẫn chạy, chỉ ẩn ô CCCD.
- Tạo, sửa, kết thúc hợp đồng, thêm hoặc chuyển đi người ở cùng, sửa người thuê đều ghi `audit_logs`.

## Chốt số và hóa đơn

Quy trình mỗi tháng:

1. **Chốt số** (`/app/readings`): nhập chỉ số mới của từng phòng đang thuê. Chỉ số cũ lấy từ kỳ trước; phòng chưa có lịch sử thì nhập chỉ số đầu. Nhân viên (role staff) cũng nhập được.
2. **Tạo hóa đơn** (`/app/invoices`): mỗi hợp đồng có ngày nằm trong kỳ được một hóa đơn nháp gồm tiền phòng (tháng đầu và tháng cuối tính theo ngày), dịch vụ và điện nước. Phòng thiếu chỉ số bị bỏ qua và được liệt kê ra. Bấm lại không tạo trùng (khóa `pg_advisory_xact_lock` cho từng chủ trọ).
3. **Xem lại nháp**: thêm khoản giảm trừ hoặc thu thêm; "Tính lại" lấy giá, hợp đồng và chỉ số mới nhất mà vẫn giữ các khoản thêm tay.
4. **Phát hành**: hạn trả = ngày phát hành + "số ngày được trả chậm" của nhà. Chỉ số đã nằm trong hóa đơn phát hành thì bị khóa.
5. **Thu tiền**: ghi nhận tiền mặt hoặc chuyển khoản, trả nhiều lần được; không cho thu quá số còn nợ. Tab "Công nợ" liệt kê mọi hóa đơn chưa thu, đánh dấu quá hạn.

Hóa đơn sai thì hủy (khi chưa có khoản thu) rồi tạo lại. Làm tròn tổng theo `tenants.settings.invoiceRoundingStep` (mặc định không làm tròn). Mọi thao tác đều ghi `audit_logs`.

### Tự tạo hóa đơn hằng tháng

Chủ trọ bật trong Cài đặt → Hóa đơn (`tenants.settings.autoInvoice`): **tắt** (mặc định), **tạo nháp**, hoặc **tạo và phát hành luôn**.

- Vercel Cron gọi `/api/cron/daily` mỗi ngày lúc 01:00 UTC (8–9 giờ sáng giờ Việt Nam; gói Hobby có thể lệch trong vòng một giờ). Route chỉ chạy khi có header `Authorization: Bearer $CRON_SECRET`.
- Từ ngày chốt số của từng nhà đến hết tháng, job tạo hóa đơn tháng hiện tại cho hợp đồng chưa có hóa đơn. Phòng chưa chốt số điện nước được thử lại sáng hôm sau.
- Mỗi hợp đồng chỉ được tạo tự động một lần mỗi tháng (bảng `invoice_auto_runs`), nên nháp chủ trọ đã xóa hay hóa đơn đã hủy không bị tạo lại. Nút "Tạo hóa đơn" bấm tay vẫn tạo được.
- Bỏ qua workspace bị khóa. Mỗi workspace chạy trong transaction RLS riêng; lỗi ở một workspace không chặn các workspace khác. Mỗi lần tạo được ghi `audit_logs` (`invoices.auto_generate`, người thực hiện trống = hệ thống); trang Hóa đơn hiện lần chạy gần nhất.

## Gửi hóa đơn cho người thuê

- Chủ trọ nhập **tài khoản nhận tiền** ở `/app/settings` (chỉ role owner sửa được). Tiền chuyển thẳng vào tài khoản này; Stayly không giữ tiền.
- Hóa đơn đã phát hành có trang công khai `/i/<token>`, không cần đăng nhập: chi tiết các khoản, số còn nợ, mã VietQR điền sẵn số tiền và nội dung `STLxxxxxx`. Trên trang hóa đơn trong app có nút sao chép tin nhắn kèm link để dán vào Zalo.
- Token có 144 bit ngẫu nhiên. Trang có `noindex`, `Referrer-Policy: no-referrer` (ảnh QR tải từ img.vietqr.io không nhận được token) và `Cache-Control: private, no-store`. Hóa đơn nháp không xem được qua link.
- Kết nối owner chỉ dùng để đổi token thành workspace; mọi dữ liệu trên trang đọc qua RLS. Trang không hiện số điện thoại, CCCD hay điều khoản hợp đồng.
- `APP_URL` trong `.env` quyết định link gửi đi; đặt đúng tên miền khi chạy thật.

## Tự động gạch nợ qua SePay

Stayly không giữ tiền: người thuê chuyển thẳng vào tài khoản của chủ trọ, còn [SePay](https://sepay.vn) theo dõi tài khoản đó và báo về Stayly qua webhook.

- **Kết nối** (chủ trọ, Cài đặt → "Tự động gạch nợ qua SePay"): bấm "Bật và lấy URL webhook" để có URL riêng `/api/webhooks/sepay/<mã>` (mã 24 ký tự ngẫu nhiên, định tuyến về đúng workspace). Trong SePay tạo webhook "Có tiền vào", dán URL, chọn xác thực API Key hoặc HMAC-SHA256, kiểu JSON, bật gửi lại khi lỗi. Dán khóa SePay vào Stayly; khóa lưu mã hóa bằng `DATA_ENCRYPTION_KEY`. Tắt thì URL cũ bị từ chối ngay.
- **Xác thực:** chỉ nhận request có `Authorization: Apikey <khóa>` hoặc chữ ký `X-SePay-Signature` hợp lệ trên `<timestamp>.<body>` (lệch tối đa 5 phút). Sai thì 401.
- **Khớp:** tìm mã `STL…` của hóa đơn trong nội dung chuyển khoản (chịu được chữ thường, khoảng trắng, gõ nhầm O/0, I/L/1), gạch vào hóa đơn đã phát hành, kỳ cũ trước, không vượt số còn nợ. Tiền chuyển ra bị bỏ qua.
- **Chống trùng:** SePay gửi lại cùng `id` khi thử lại; `payments(bank_account_id, provider_txn_id)` là unique nên lần sau không ghi gì và vẫn trả `{"success": true}`.
- **Tiền vào** (`/app/payments`): khoản không có mã, hoặc dư sau khi gạch, chờ chủ trọ/quản lý gán vào hóa đơn hoặc bỏ qua. Trên trang hóa đơn, khoản chuyển khoản chỉ "Gỡ khỏi hóa đơn" (quay lại Tiền vào), không xóa được. Mọi thao tác ghi `audit_logs`.

## Trang cho người thuê (`/r/<mã>`)

Mỗi hợp đồng có thể có một link cố định để người thuê tự xem, không cần tài khoản.

- **Tạo:** trong trang hợp đồng, thẻ "Trang cho người thuê" → "Tạo link". Có sẵn tin nhắn mẫu để dán vào Zalo.
- **Người thuê thấy:** phòng, nhà, thời hạn, tiền phòng, tổng còn phải trả (báo quá hạn), mọi hóa đơn đã phát hành (bấm vào để mở trang hóa đơn có mã QR) và lịch sử đã trả. Không có số điện thoại, CCCD, tiền cọc hay ghi chú của chủ trọ; hóa đơn nháp và đã hủy không hiện.
- **Đổi link:** link cũ hết hiệu lực ngay (ví dụ người thuê đổi điện thoại). **Tắt link:** trang không mở được nữa cho tới khi tạo link mới. Mọi thao tác ghi vào nhật ký.
- Bảo mật như trang hóa đơn: mã 24 ký tự ngẫu nhiên, không cho công cụ tìm kiếm lập chỉ mục, không gửi Referer, không cache.

## Thu tiền gói Stayly (`/app/billing`)

Chủ trọ trả tiền gói bằng chuyển khoản vào tài khoản của Stayly; SePay báo về và workspace được gia hạn ngay.

- **Kỳ hạn:** 1, 6 (giảm 10%) hoặc 12 tháng (giảm 20%), giá làm tròn xuống nghìn đồng. Chủ workspace chọn gói ở `/app/billing`, nhận mã QR với nội dung `STYxxxxxx`. Mỗi workspace chỉ có một đơn chờ; tạo đơn mới thì đơn cũ bị hủy (nhưng nếu khách vẫn chuyển theo QR cũ, tiền vẫn được ghi nhận).
- **Gia hạn:** cùng gói thì cộng nối từ hạn cũ; đang dùng thử thì tính từ ngày hết dùng thử; đổi gói thì số ngày còn lại được quy đổi theo tỉ lệ giá.
- **Hết hạn:** job hằng ngày nhắc qua email 3 ngày trước khi hết hạn; hết hạn (dùng thử hoặc gói trả phí) thì chuyển sang **Quá hạn** và có 7 ngày để gia hạn (vẫn dùng bình thường, có banner nhắc); quá 7 ngày thì **tự khóa**. Workspace bị khóa vì chưa trả chỉ mở được trang Gói dịch vụ; trả tiền xong mở lại ngay. Khóa do quản trị viên thì trả tiền không tự mở. Chủ trọ cũng có thể chuyển về gói miễn phí nếu số phòng nằm trong giới hạn.
- **Workspace thứ hai** của cùng một chủ bắt đầu ở gói miễn phí, không có dùng thử.
- **Khoản không khớp** (không ghi mã, sai mã, chuyển thiếu) chờ ở `/admin/billing`: gán vào đơn theo mã, bỏ qua có ghi lý do, hoặc xác nhận tay đơn trả tiền mặt.

Cài đặt (một lần):

1. Vercel → Environment Variables: `STAYLY_BANK_BIN` (mã BIN ngân hàng, ví dụ `970422` MB), `STAYLY_BANK_ACCOUNT_NUMBER`, `STAYLY_BANK_ACCOUNT_NAME` (in hoa không dấu, đúng tên chủ tài khoản), `SEPAY_STAYLY_KEY` (chuỗi ngẫu nhiên, `npm run gen:key`). Thiếu biến ngân hàng thì trang Gói dịch vụ báo chưa nhận thanh toán online.
2. SePay của tài khoản Stayly → Webhooks → thêm: URL `https://stayly.kivon.tech/api/webhooks/sepay-stayly`, sự kiện "Có tiền vào", kiểu xác thực **API Key** với giá trị `SEPAY_STAYLY_KEY`, content-type JSON.

## Quản trị Stayly (`/admin`)

Khu vực cho nhân viên Stayly, tách hẳn khỏi vai trò trong workspace (chủ, quản lý, nhân viên là quyền bên trong một nhà trọ).

- **Đăng nhập riêng:** vào thẳng `/admin/login`. Mỗi khu vực có đường vào và phiên đăng nhập riêng, không có nút chuyển qua lại: đăng nhập ở `/login` (chủ trọ) không vào được `/admin`, và ngược lại. Phiên admin hết hạn sau 12 giờ, cookie chỉ gửi kèm các trang `/admin`.
- **Ai vào được:** chỉ tài khoản có trong bảng `platform_admins`; tài khoản khác đăng nhập ở `/admin/login` nhận cùng thông báo như sai mật khẩu. Quyền chỉ cấp bằng dòng lệnh, web không có nút nào làm việc này:

```bash
npm run admin -- grant ban@example.com    # tài khoản phải đăng ký trên web trước
npm run admin -- revoke ban@example.com
npm run admin -- list
# Production: npm run prod:admin -- grant ban@example.com
```

- **Làm được gì:** xem số liệu tổng, danh sách chủ trọ (tìm theo tên, email; lọc theo trạng thái), đổi gói, tạm khóa / mở lại / hủy workspace (bắt buộc ghi lý do khi khóa), gia hạn dùng thử (cả khi dùng thử đã hết mà chưa trả tiền lần nào), xử lý thanh toán gói ở `/admin/billing`.
- **Không xem được:** người thuê, CCCD, hợp đồng, tiền nợ bên trong nhà trọ. Trang admin chỉ đếm số lượng.
- **Hiệu lực:** workspace bị khóa hoặc hủy thì mọi thành viên bị chuyển về trang chọn nhà trọ ngay lần bấm tiếp theo; link hóa đơn đã gửi cho người thuê vẫn mở được. Gói giới hạn số phòng: vượt giới hạn thì không thêm phòng mới được, phòng cũ giữ nguyên.
- **Nhật ký:** mọi thao tác ghi vào `platform_audit_logs` (ai, lúc nào, đổi gì), xem ở `/admin/log` và trong trang từng chủ trọ.

## Theo dõi lỗi (Sentry)

Lỗi ở server (trang, route handler, server action, proxy), lỗi trong trình duyệt, và các lỗi đã bắt nhưng cần biết (cron, gửi email: `reportError` / `reportProblem` trong `src/lib/observability/report.ts`) được gửi về Sentry.

- Chỉ bật khi có `NEXT_PUBLIC_SENTRY_DSN`. Chỉ gửi lỗi: không đo hiệu năng, không ghi lại màn hình (session replay), không đếm phiên trình duyệt (gói này kèm IP).
- Dữ liệu ra nước ngoài nên mọi sự kiện đi qua `scrubEvent` (`src/lib/observability/scrub.ts`, có test): bỏ cookie, header (trừ user-agent), query string, body, biến cục bộ; che mã bí mật trong `/i/`, `/r/`, `/reset-password/`, webhook; thay email và dãy số dài (CCCD, điện thoại, số tài khoản) bằng `[email]`, `[number]`. Người dùng chỉ gắn id.
- Source map chỉ tải lên khi có `SENTRY_AUTH_TOKEN`, `SENTRY_ORG`, `SENTRY_PROJECT` lúc build.

## Pháp lý và dữ liệu cá nhân

Theo Luật Bảo vệ dữ liệu cá nhân 91/2025/QH15 và Nghị định 356/2025/NĐ-CP (thay Nghị định 13/2023 từ 01/01/2026).

- `/terms` và `/privacy`: Điều khoản sử dụng (có phần Stayly xử lý dữ liệu thay chủ trọ) và Chính sách bảo mật. Tên người vận hành, email liên hệ và phiên bản nằm ở `src/lib/legal.ts`.
- Đăng ký bắt buộc tick đồng ý (không tick sẵn); lưu `users.terms_version` và `terms_accepted_at`. Đổi `TERMS_VERSION` khi nội dung thay đổi đáng kể: mọi tài khoản bị chuyển tới `/accept-terms` ở lần mở tiếp theo.
- Chủ trọ là bên kiểm soát dữ liệu người thuê, Stayly là bên xử lý. Nhập số CCCD phải tick "Người thuê đã đồng ý"; lưu `renters.id_consent_at` và `id_consent_by` làm bằng chứng. Sửa người thuê có ô "Xóa số CCCD đã lưu" (ghi nhật ký).
- Trang hóa đơn `/i` và trang người thuê `/r` có link tới mục "Dành cho người thuê" của chính sách.

## Triển khai (Vercel + Neon)

Bản chạy thật ở `https://stayly.kivon.tech`. App chạy trên Vercel (vùng `sin1`, đặt trong `vercel.json`), database là Neon (Postgres, vùng AWS Singapore).

**1. Database (làm một lần)**

1. Tạo project Neon ở vùng AWS Asia Pacific (Singapore).
2. Tạo file `.env.neon` (git bỏ qua) với chuỗi kết nối của role owner mà Neon cấp:
   `NEON_ROOT_URL=postgresql://neondb_owner:...@ep-xxx.ap-southeast-1.aws.neon.tech/neondb?sslmode=require`
3. Chạy:

```bash
npm run prod:init-neon    # tạo stayly_owner và stayly_app, ghi bí mật vào .env.production.local
npm run prod:migrate      # tạo bảng và RLS
npm run prod:bootstrap    # thêm các gói (free, starter, pro); chạy lại không sao
npm run prod:verify-rls   # phải ra "All RLS checks passed."
```

`prod:init-neon` không in mật khẩu ra màn hình, chỉ ghi vào `.env.production.local`. Nếu file này đã có thì script dừng để tránh tạo role mới đè lên. Sao lưu `DATA_ENCRYPTION_KEY` ở chỗ an toàn: mất khóa thì không đọc lại được số CCCD đã lưu.

**2. Vercel**

1. Import repo GitHub vào Vercel (Framework: Next.js, giữ lệnh build mặc định).
2. Settings → Environment Variables, môi trường Production: chép 4 biến `DATABASE_URL`, `DATABASE_ADMIN_URL`, `DATA_ENCRYPTION_KEY`, `APP_URL` từ `.env.production.local`, thêm `CRON_SECRET` (chuỗi ngẫu nhiên, ví dụ từ `npm run gen:key`) cho job hằng ngày (hết hạn gói, tự tạo hóa đơn), các biến thu tiền gói (xem phần Thu tiền gói Stayly), `NEXT_PUBLIC_SENTRY_DSN` (và tùy chọn `SENTRY_AUTH_TOKEN`, `SENTRY_ORG`, `SENTRY_PROJECT`) cho theo dõi lỗi, và `RESEND_API_KEY` (cùng `EMAIL_FROM` nếu đổi người gửi) để gửi email quên mật khẩu.
   `DATABASE_URL` dùng host `-pooler` của Neon (role app, chịu RLS); `DATABASE_ADMIN_URL` là kết nối trực tiếp của role owner.
3. Deploy. Mỗi lần push lên `main` Vercel tự deploy lại.

**3. Tên miền**

1. Vercel → Settings → Domains → thêm `stayly.kivon.tech`.
2. Ở nơi quản lý DNS của `kivon.tech`, thêm bản ghi `CNAME`, tên `stayly`, giá trị đúng như Vercel hiển thị. Vercel tự cấp HTTPS khi bản ghi có hiệu lực.

**Khi có migration mới:** chạy `npm run prod:migrate` trước khi push code dùng đến bảng hoặc cột mới.

## Cấu trúc

```
db/init.sql                 Tạo database và role (một lần)
drizzle/                    Migration sinh từ schema
scripts/seed.ts             Dữ liệu mẫu
scripts/verify-rls.ts       Kiểm tra cách ly tenant
src/db/schema/
  platform.ts               plans, tenants, users, memberships, subscriptions, audit_logs
  property.ts               properties (nhà), rooms, services (bảng giá)
  contracts.ts              renters, contracts, contract_members, contract_services
  billing.ts                meter_readings, invoices, invoice_lines
  payments.ts               bank_accounts, payments, payment_allocations
  notifications.ts          notifications (ZNS, SMS, link thủ công)
src/db/client.ts            createDb, withTenant (dùng được trong script)
src/db/index.ts             Pool dùng chung cho app (server-only)
src/lib/billing/calc.ts     Tính hóa đơn: bậc thang, tính theo ngày, nợ cũ, làm tròn
src/lib/billing/generate.ts Tạo và tính lại hóa đơn cho một hợp đồng trong transaction
src/lib/payments/reference.ts  Mã chuyển khoản STLxxxxxx, đọc nội dung CK, link VietQR
src/lib/subscription/       Kỳ hạn, giá, hết hạn (rules.ts) và thu tiền gói Stayly (billing.ts)
```

## Quy ước dữ liệu

- Tiền lưu bằng số nguyên đồng (`bigint`).
- Kỳ hóa đơn là ngày đầu tháng (`2026-12-01`).
- Mỗi hóa đơn có `payment_ref` để khớp chuyển khoản và `public_token` cho trang xem công khai.
- Webhook ngân hàng gửi lại không bị ghi trùng nhờ unique `(bank_account_id, provider_txn_id)`.
- Số CCCD và webhook secret mã hóa ở tầng ứng dụng trước khi lưu (`*_encrypted`).

## Việc tiếp theo

- Mời thành viên vào workspace (dùng lại phần gửi email)
- Casso / payOS (cùng luồng với SePay)
- Đăng ký Zalo OA và template ZNS
