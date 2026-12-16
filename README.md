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

2. Tạo file `.env` từ `.env.example` và điền hai mật khẩu vừa đặt.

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

`adminDb` bỏ qua RLS. Chỉ dùng nó cho việc vốn dĩ liên quan nhiều tenant: đăng ký, đăng nhập, định tuyến webhook ngân hàng, trang hóa đơn công khai tra theo token, cron chạy cho mọi tenant.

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
src/lib/payments/reference.ts  Mã chuyển khoản STLxxxxxx, đọc nội dung CK, link VietQR
```

## Quy ước dữ liệu

- Tiền lưu bằng số nguyên đồng (`bigint`).
- Kỳ hóa đơn là ngày đầu tháng (`2026-12-01`).
- Mỗi hóa đơn có `payment_ref` để khớp chuyển khoản và `public_token` cho trang xem công khai.
- Webhook ngân hàng gửi lại không bị ghi trùng nhờ unique `(bank_account_id, provider_txn_id)`.
- Số CCCD và webhook secret phải mã hóa ở tầng ứng dụng trước khi lưu (`*_encrypted`).

## Việc tiếp theo

- Mời thành viên vào workspace, quên mật khẩu (cần dịch vụ gửi email)
- Màn hình nhà, phòng, hợp đồng, chốt số điện nước
- Job tạo hóa đơn hàng tháng (pg-boss), webhook SePay/Casso và khớp thanh toán
- Trang hóa đơn công khai có mã VietQR
- Đăng ký Zalo OA và template ZNS
