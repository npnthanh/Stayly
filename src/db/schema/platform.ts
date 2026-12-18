import { sql } from "drizzle-orm";
import {
  boolean,
  index,
  integer,
  jsonb,
  pgEnum,
  pgPolicy,
  pgTable,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import {
  appRole,
  currentTenantId,
  currentUserId,
  id,
  money,
  tenantIsolation,
  timestamps,
} from "./_shared";

/* ------------------------------------------------------------------ */
/* Global tables: Stayly's own plans, workspaces and user accounts.    */
/* ------------------------------------------------------------------ */

export const tenantStatus = pgEnum("tenant_status", [
  "trialing",
  "active",
  "past_due",
  "suspended",
  "cancelled",
]);

export const memberRole = pgEnum("member_role", ["owner", "manager", "staff"]);

/** Which area a login session belongs to: landlords (/app) or Stayly staff (/admin). */
export const sessionScope = pgEnum("session_scope", ["app", "admin"]);

export const billingOrderStatus = pgEnum("billing_order_status", ["pending", "paid", "cancelled"]);

export const subscriptionStatus = pgEnum("subscription_status", [
  "trialing",
  "active",
  "past_due",
  "cancelled",
]);

/** Gói cước Stayly bán cho chủ trọ. */
export const plans = pgTable(
  "plans",
  {
    id: id(),
    code: text().notNull().unique(),
    name: text().notNull(),
    /** null = unlimited */
    maxRooms: integer(),
    priceMonthly: money().notNull(),
    znsQuotaMonthly: integer().notNull().default(0),
    isActive: boolean().notNull().default(true),
    ...timestamps,
  },
  () => [
    // Readable by everyone, writable only by the owner role (admin tools).
    pgPolicy("plans_read_all", { for: "select", to: appRole, using: sql`true` }),
  ],
);

/** Một workspace = một chủ trọ (hoặc công ty quản lý). */
export const tenants = pgTable(
  "tenants",
  {
    id: id(),
    name: text().notNull(),
    /** Dùng cho subdomain sau này: <slug>.stayly.vn */
    slug: text().notNull().unique(),
    status: tenantStatus().notNull().default("trialing"),
    planId: uuid().references(() => plans.id),
    trialEndsAt: timestamp({ withTimezone: true }),
    settings: jsonb().$type<TenantSettings>().notNull().default({}),
    /** Hết hạn gói đã trả (null: chưa trả lần nào, hoặc gói miễn phí / do Stayly tặng). */
    paidUntil: timestamp({ withTimezone: true }),
    /** Vì sao bị khóa: "billing" = quá hạn thanh toán (trả tiền là tự mở), còn lại do admin. */
    suspendReason: text(),
    /** Email nhắc gia hạn gần nhất (vd "expiring:2026-12-20"), để không gửi trùng. */
    lastBillingNotice: text(),
    ...timestamps,
  },
  () => [
    // The app can read and update its own workspace; creating one is a signup job (admin connection).
    pgPolicy("tenants_select_own", { for: "select", to: appRole, using: sql`id = ${currentTenantId}` }),
    pgPolicy("tenants_update_own", {
      for: "update",
      to: appRole,
      using: sql`id = ${currentTenantId}`,
      withCheck: sql`id = ${currentTenantId}`,
    }),
  ],
);

export type TenantSettings = {
  invoiceRoundingStep?: number; // e.g. 1000 => làm tròn tới 1.000đ
  defaultPaymentDueDays?: number;
  znsEnabled?: boolean;
  /** Monthly job: off (default), create drafts, or create and issue them. */
  autoInvoice?: "off" | "draft" | "issue";
};

/** Reusable tenant_id column for every tenant-owned table. */
export const tenantId = () =>
  uuid()
    .notNull()
    .references(() => tenants.id, { onDelete: "cascade" });

/** Tài khoản đăng nhập (chủ trọ, quản lý, nhân viên). Một user có thể thuộc nhiều workspace. */
export const users = pgTable(
  "users",
  {
    id: id(),
    email: text().notNull(),
    phone: text(),
    fullName: text().notNull(),
    /** Auth provider will decide; kept nullable for OTP / OAuth logins. */
    passwordHash: text(),
    /** Phiên bản Điều khoản + Chính sách bảo mật đã đồng ý (src/lib/legal.ts) và lúc đồng ý. */
    termsVersion: text(),
    termsAcceptedAt: timestamp({ withTimezone: true }),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("users_email_lower_idx").on(sql`lower(${t.email})`),
    // Visible: yourself, and members of the current workspace.
    pgPolicy("users_select_self_or_member", {
      for: "select",
      to: appRole,
      using: sql`id = ${currentUserId} or exists (select 1 from memberships m where m.user_id = users.id)`,
    }),
    pgPolicy("users_update_self", {
      for: "update",
      to: appRole,
      using: sql`id = ${currentUserId}`,
      withCheck: sql`id = ${currentUserId}`,
    }),
  ],
);

export const memberships = pgTable(
  "memberships",
  {
    id: id(),
    tenantId: tenantId(),
    userId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    role: memberRole().notNull().default("staff"),
    ...timestamps,
  },
  (t) => [
    unique().on(t.tenantId, t.userId),
    index().on(t.userId),
    tenantIsolation("memberships"),
  ],
);

/**
 * Phiên đăng nhập. Cookie chỉ giữ token ngẫu nhiên; ở đây lưu SHA-256 của token,
 * nên lộ bảng này cũng không dùng được để đăng nhập.
 * RLS bật mà không có policy: role app không đọc được, chỉ admin connection dùng.
 */
export const sessions = pgTable(
  "sessions",
  {
    id: id(),
    tokenHash: text().notNull().unique(),
    userId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    /** Khu vực của phiên: mỗi khu đăng nhập riêng, cookie riêng. */
    scope: sessionScope().notNull().default("app"),
    /** Workspace đang làm việc. Luôn kiểm tra lại membership trước khi dùng. */
    activeTenantId: uuid().references(() => tenants.id, { onDelete: "set null" }),
    expiresAt: timestamp({ withTimezone: true }).notNull(),
    userAgent: text(),
    ip: text(),
    ...timestamps,
  },
  (t) => [index().on(t.userId), index().on(t.expiresAt)],
).enableRLS();

/** Lịch sử đăng nhập, dùng để chặn dò mật khẩu. Chỉ admin connection dùng. */
export const loginAttempts = pgTable(
  "login_attempts",
  {
    id: id(),
    email: text().notNull(), // đã chuẩn hóa chữ thường
    ip: text(),
    succeeded: boolean().notNull(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index().on(t.email, t.createdAt)],
).enableRLS();

/**
 * Link đặt lại mật khẩu gửi qua email. Chỉ lưu SHA-256 của mã; dùng một lần, hết hạn
 * sau 60 phút. Chỉ admin connection dùng (RLS bật, không có policy).
 */
export const passwordResets = pgTable(
  "password_resets",
  {
    id: id(),
    userId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: text().notNull().unique(),
    expiresAt: timestamp({ withTimezone: true }).notNull(),
    usedAt: timestamp({ withTimezone: true }),
    ip: text(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index().on(t.userId, t.createdAt), index().on(t.ip, t.createdAt)],
).enableRLS();

/**
 * Đơn gia hạn gói Stayly: chủ trọ chọn gói và kỳ, chuyển khoản kèm mã `code` (STY…).
 * Chủ trọ đọc được đơn của mình; mọi thay đổi do Stayly ghi (admin connection).
 */
export const billingOrders = pgTable(
  "billing_orders",
  {
    id: id(),
    tenantId: tenantId(),
    planId: uuid()
      .notNull()
      .references(() => plans.id),
    months: integer().notNull(),
    amount: money().notNull(),
    code: text().notNull().unique(),
    status: billingOrderStatus().notNull().default("pending"),
    createdBy: uuid().references(() => users.id, { onDelete: "set null" }),
    paidAt: timestamp({ withTimezone: true }),
    /** "sepay" hoặc "manual" (admin xác nhận tay). */
    paidVia: text(),
    periodStart: timestamp({ withTimezone: true }),
    periodEnd: timestamp({ withTimezone: true }),
    ...timestamps,
  },
  (t) => [
    index().on(t.tenantId, t.createdAt),
    pgPolicy("billing_orders_select_own", { for: "select", to: appRole, using: sql`tenant_id = ${currentTenantId}` }),
  ],
);

/** Tiền chuyển vào tài khoản của Stayly (SePay báo về). Chỉ admin connection dùng. */
export const staylyPayments = pgTable(
  "stayly_payments",
  {
    id: id(),
    providerTxnId: text().notNull().unique(),
    amount: money().notNull(),
    paidAt: timestamp({ withTimezone: true }).notNull(),
    content: text(),
    /** matched | underpaid | unmatched | resolved */
    status: text().notNull(),
    orderId: uuid().references(() => billingOrders.id, { onDelete: "set null" }),
    note: text(),
    raw: jsonb(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index().on(t.status, t.createdAt)],
).enableRLS();

/** Lịch sử thuê bao Stayly của mỗi workspace. Ghi bởi job billing (admin connection). */
export const subscriptions = pgTable(
  "subscriptions",
  {
    id: id(),
    tenantId: tenantId(),
    planId: uuid()
      .notNull()
      .references(() => plans.id),
    status: subscriptionStatus().notNull(),
    currentPeriodStart: timestamp({ withTimezone: true }).notNull(),
    currentPeriodEnd: timestamp({ withTimezone: true }).notNull(),
    cancelAt: timestamp({ withTimezone: true }),
    ...timestamps,
  },
  (t) => [
    index().on(t.tenantId),
    pgPolicy("subscriptions_select_own", {
      for: "select",
      to: appRole,
      using: sql`tenant_id = ${currentTenantId}`,
    }),
  ],
);

/**
 * Quản trị viên Stayly (không phải chủ trọ). Chỉ thêm/bớt bằng script `admin`.
 * RLS bật mà không có policy: role app không đọc được, chỉ admin connection dùng.
 */
export const platformAdmins = pgTable("platform_admins", {
  userId: uuid()
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
}).enableRLS();

/** Nhật ký thao tác của quản trị viên Stayly trên các workspace. Chỉ admin connection dùng. */
export const platformAuditLogs = pgTable(
  "platform_audit_logs",
  {
    id: id(),
    /** null = thao tác từ script dòng lệnh. */
    actorUserId: uuid().references(() => users.id, { onDelete: "set null" }),
    action: text().notNull(), // e.g. "tenant.change_plan", "tenant.change_status"
    tenantId: uuid().references(() => tenants.id, { onDelete: "set null" }),
    data: jsonb(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index().on(t.tenantId, t.createdAt), index().on(t.createdAt)],
).enableRLS();

/** Nhật ký thao tác (phục vụ Nghị định 13/2023). Chỉ thêm và đọc, không sửa xóa. */
export const auditLogs = pgTable(
  "audit_logs",
  {
    id: id(),
    tenantId: tenantId(),
    actorUserId: uuid().references(() => users.id, { onDelete: "set null" }),
    action: text().notNull(), // e.g. "renter.view_id_number", "invoice.void"
    entity: text().notNull(),
    entityId: uuid(),
    data: jsonb(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index().on(t.tenantId, t.createdAt),
    pgPolicy("audit_logs_select", { for: "select", to: appRole, using: sql`tenant_id = ${currentTenantId}` }),
    pgPolicy("audit_logs_insert", { for: "insert", to: appRole, withCheck: sql`tenant_id = ${currentTenantId}` }),
  ],
);
