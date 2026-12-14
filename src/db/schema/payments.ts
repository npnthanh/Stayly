import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  foreignKey,
  index,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { id, money, tenantIsolation, timestamps } from "./_shared";
import { invoices } from "./billing";
import { tenantId, users } from "./platform";

export const bankProvider = pgEnum("bank_provider", ["sepay", "casso", "payos", "manual"]);
export const paymentMethod = pgEnum("payment_method", ["bank_transfer", "cash", "other"]);
export const paymentStatus = pgEnum("payment_status", [
  "unmatched", // chưa khớp được hóa đơn, chờ chủ trọ xử lý
  "matched", // đã phân bổ hết
  "partially_matched", // phân bổ một phần, còn dư
  "ignored", // không liên quan (chủ trọ đánh dấu)
]);

/** Tài khoản ngân hàng của chủ trọ, nhận tiền trực tiếp (Stayly không giữ tiền). */
export const bankAccounts = pgTable(
  "bank_accounts",
  {
    id: id(),
    tenantId: tenantId(),
    provider: bankProvider().notNull().default("manual"),
    /** Mã BIN ngân hàng theo chuẩn VietQR/NAPAS, vd "970436" (Vietcombank). */
    bankBin: text().notNull(),
    bankName: text().notNull(),
    accountNumber: text().notNull(),
    accountName: text().notNull(),
    /** Id tài khoản bên SePay/Casso/payOS, dùng để định tuyến webhook về đúng tenant. */
    providerAccountId: text(),
    /** Secret xác thực webhook, lưu dạng đã mã hóa. */
    webhookSecretEncrypted: text(),
    isDefault: boolean().notNull().default(false),
    isActive: boolean().notNull().default(true),
    ...timestamps,
  },
  (t) => [
    unique().on(t.tenantId, t.id),
    uniqueIndex("bank_accounts_provider_account_idx")
      .on(t.provider, t.providerAccountId)
      .where(sql`provider_account_id is not null`),
    uniqueIndex("bank_accounts_one_default_per_tenant").on(t.tenantId).where(sql`is_default`),
    tenantIsolation("bank_accounts"),
  ],
);

/** Một khoản tiền thực nhận (từ webhook ngân hàng hoặc ghi tay). */
export const payments = pgTable(
  "payments",
  {
    id: id(),
    tenantId: tenantId(),
    bankAccountId: uuid(),
    method: paymentMethod().notNull(),
    amount: money().notNull(),
    paidAt: timestamp({ withTimezone: true }).notNull(),
    /** Mã giao dịch phía provider, đảm bảo webhook gửi lại không bị ghi trùng. */
    providerTxnId: text(),
    /** Nội dung chuyển khoản gốc. */
    content: text(),
    payerName: text(),
    status: paymentStatus().notNull().default("unmatched"),
    recordedBy: uuid().references(() => users.id, { onDelete: "set null" }),
    note: text(),
    raw: jsonb(),
    ...timestamps,
  },
  (t) => [
    unique().on(t.tenantId, t.id),
    uniqueIndex("payments_provider_txn_idx")
      .on(t.bankAccountId, t.providerTxnId)
      .where(sql`provider_txn_id is not null`),
    index().on(t.tenantId, t.status),
    check("payments_amount_positive", sql`amount > 0`),
    foreignKey({
      name: "payments_bank_account_fk",
      columns: [t.tenantId, t.bankAccountId],
      foreignColumns: [bankAccounts.tenantId, bankAccounts.id],
    }),
    tenantIsolation("payments"),
  ],
);

/** Phân bổ một khoản tiền vào một hay nhiều hóa đơn (trả gộp, trả thiếu, trả dư). */
export const paymentAllocations = pgTable(
  "payment_allocations",
  {
    id: id(),
    tenantId: tenantId(),
    paymentId: uuid().notNull(),
    invoiceId: uuid().notNull(),
    amount: money().notNull(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique().on(t.paymentId, t.invoiceId),
    index().on(t.invoiceId),
    check("payment_allocations_amount_positive", sql`amount > 0`),
    foreignKey({
      name: "payment_allocations_payment_fk",
      columns: [t.tenantId, t.paymentId],
      foreignColumns: [payments.tenantId, payments.id],
    }).onDelete("cascade"),
    foreignKey({
      name: "payment_allocations_invoice_fk",
      columns: [t.tenantId, t.invoiceId],
      foreignColumns: [invoices.tenantId, invoices.id],
    }),
    tenantIsolation("payment_allocations"),
  ],
);
