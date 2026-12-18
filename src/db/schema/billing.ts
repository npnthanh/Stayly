import { sql } from "drizzle-orm";
import {
  check,
  date,
  foreignKey,
  index,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { id, money, tenantIsolation, timestamps } from "./_shared";
import { contracts } from "./contracts";
import { tenantId, users } from "./platform";
import { rooms, services } from "./property";

export const invoiceStatus = pgEnum("invoice_status", [
  "draft",
  "issued",
  "partially_paid",
  "paid",
  "void",
]);

export const invoiceLineKind = pgEnum("invoice_line_kind", [
  "rent",
  "service",
  "debt_carryover",
  "deposit",
  "discount",
  "adjustment",
]);

/** Chỉ số đồng hồ điện / nước theo tháng. */
export const meterReadings = pgTable(
  "meter_readings",
  {
    id: id(),
    tenantId: tenantId(),
    roomId: uuid().notNull(),
    serviceId: uuid().notNull(),
    /** Ngày đầu tháng của kỳ, vd 2026-12-01. */
    period: date().notNull(),
    previousValue: numeric({ precision: 12, scale: 2, mode: "number" }).notNull(),
    currentValue: numeric({ precision: 12, scale: 2, mode: "number" }).notNull(),
    photoUrl: text(),
    recordedBy: uuid().references(() => users.id, { onDelete: "set null" }),
    recordedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    ...timestamps,
  },
  (t) => [
    unique().on(t.tenantId, t.id),
    unique().on(t.roomId, t.serviceId, t.period),
    check("meter_readings_period_first_day", sql`extract(day from period) = 1`),
    foreignKey({
      name: "meter_readings_room_fk",
      columns: [t.tenantId, t.roomId],
      foreignColumns: [rooms.tenantId, rooms.id],
    }).onDelete("cascade"),
    foreignKey({
      name: "meter_readings_service_fk",
      columns: [t.tenantId, t.serviceId],
      foreignColumns: [services.tenantId, services.id],
    }),
    tenantIsolation("meter_readings"),
  ],
);

export const invoices = pgTable(
  "invoices",
  {
    id: id(),
    tenantId: tenantId(),
    contractId: uuid().notNull(),
    roomId: uuid().notNull(),
    code: text().notNull(), // "HDN-202612-0001"
    period: date().notNull(),
    issueDate: date(),
    dueDate: date(),
    subtotal: money().notNull().default(0),
    discount: money().notNull().default(0),
    total: money().notNull().default(0),
    /** Tổng đã phân bổ từ payment_allocations, cập nhật trong cùng transaction. */
    paidAmount: money().notNull().default(0),
    status: invoiceStatus().notNull().default("draft"),
    /** Token khó đoán cho trang hóa đơn công khai pay.stayly.vn/i/<token>. */
    publicToken: text().notNull().unique(),
    /** Mã ghi trong nội dung chuyển khoản, vd "STL7K2M9Q". Dùng để khớp giao dịch ngân hàng. */
    paymentRef: text().notNull().unique(),
    note: text(),
    issuedAt: timestamp({ withTimezone: true }),
    voidedAt: timestamp({ withTimezone: true }),
    ...timestamps,
  },
  (t) => [
    unique().on(t.tenantId, t.id),
    unique().on(t.tenantId, t.code),
    // One live invoice per contract per period; voided ones may be re-issued.
    uniqueIndex("invoices_one_per_contract_period")
      .on(t.contractId, t.period)
      .where(sql`status <> 'void'`),
    index().on(t.tenantId, t.status, t.dueDate),
    check("invoices_amounts_valid", sql`total >= 0 and paid_amount >= 0 and discount >= 0`),
    foreignKey({
      name: "invoices_contract_fk",
      columns: [t.tenantId, t.contractId],
      foreignColumns: [contracts.tenantId, contracts.id],
    }),
    foreignKey({
      name: "invoices_room_fk",
      columns: [t.tenantId, t.roomId],
      foreignColumns: [rooms.tenantId, rooms.id],
    }),
    tenantIsolation("invoices"),
  ],
);

export const invoiceLines = pgTable(
  "invoice_lines",
  {
    id: id(),
    tenantId: tenantId(),
    invoiceId: uuid().notNull(),
    kind: invoiceLineKind().notNull(),
    serviceId: uuid(),
    meterReadingId: uuid(),
    description: text().notNull(),
    quantity: numeric({ precision: 12, scale: 2, mode: "number" }).notNull().default(1),
    unitPrice: money().notNull().default(0),
    /** Thành tiền đã làm tròn. Âm cho dòng giảm trừ. */
    amount: money().notNull(),
    sortOrder: smallint().notNull().default(0),
    /** Chi tiết tính toán (bậc thang, số ngày tính theo tỷ lệ...) để hiển thị lại cho người thuê. */
    meta: jsonb(),
    ...timestamps,
  },
  (t) => [
    index().on(t.invoiceId),
    foreignKey({
      name: "invoice_lines_invoice_fk",
      columns: [t.tenantId, t.invoiceId],
      foreignColumns: [invoices.tenantId, invoices.id],
    }).onDelete("cascade"),
    foreignKey({
      name: "invoice_lines_service_fk",
      columns: [t.tenantId, t.serviceId],
      foreignColumns: [services.tenantId, services.id],
    }),
    foreignKey({
      name: "invoice_lines_reading_fk",
      columns: [t.tenantId, t.meterReadingId],
      foreignColumns: [meterReadings.tenantId, meterReadings.id],
    }),
    tenantIsolation("invoice_lines"),
  ],
);

/**
 * One row per contract and period that the monthly job has already handled. The job
 * never drafts a second invoice for a pair listed here, so a draft the landlord deleted
 * (or an invoice they voided) is not quietly recreated the next morning.
 */
export const invoiceAutoRuns = pgTable(
  "invoice_auto_runs",
  {
    tenantId: tenantId(),
    contractId: uuid().notNull(),
    period: date().notNull(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.contractId, t.period] }),
    foreignKey({
      name: "invoice_auto_runs_contract_fk",
      columns: [t.tenantId, t.contractId],
      foreignColumns: [contracts.tenantId, contracts.id],
    }).onDelete("cascade"),
    tenantIsolation("invoice_auto_runs"),
  ],
);
