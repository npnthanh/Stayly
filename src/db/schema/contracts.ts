import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  date,
  foreignKey,
  index,
  pgEnum,
  pgTable,
  smallint,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { id, money, tenantIsolation, timestamps } from "./_shared";
import { tenantId, users } from "./platform";
import { rooms, services } from "./property";

export const contractStatus = pgEnum("contract_status", ["draft", "active", "ended", "terminated"]);

/** Người thuê. Dữ liệu cá nhân nhạy cảm: mã hóa id_number ở tầng ứng dụng trước khi lưu. */
export const renters = pgTable(
  "renters",
  {
    id: id(),
    tenantId: tenantId(),
    fullName: text().notNull(),
    phone: text(),
    email: text(),
    /** Số CCCD, mã hóa AES-256-GCM (src/lib/crypto.ts). */
    idNumberEncrypted: text(),
    /** 4 số cuối CCCD, để hiển thị và tìm kiếm mà không cần giải mã. */
    idNumberLast4: text(),
    /** Chủ trọ xác nhận người thuê đã đồng ý cho lưu CCCD: lúc nào, tài khoản nào. */
    idConsentAt: timestamp({ withTimezone: true }),
    idConsentBy: uuid().references(() => users.id, { onDelete: "set null" }),
    idIssuedDate: date(),
    dateOfBirth: date(),
    permanentAddress: text(),
    /** Zalo user id khi người thuê đã follow OA (phục vụ tin nhắn OA). */
    zaloUserId: text(),
    notes: text(),
    ...timestamps,
  },
  (t) => [
    unique().on(t.tenantId, t.id),
    index().on(t.tenantId, t.phone),
    tenantIsolation("renters"),
  ],
);

export const contracts = pgTable(
  "contracts",
  {
    id: id(),
    tenantId: tenantId(),
    roomId: uuid().notNull(),
    code: text().notNull(), // "HD-2026-0001"
    status: contractStatus().notNull().default("draft"),
    startDate: date().notNull(),
    endDate: date(),
    /** Ngày trả phòng thực tế, dùng để tính tiền tháng cuối. */
    moveOutDate: date(),
    rentAmount: money().notNull(),
    depositAmount: money().notNull().default(0),
    /** 1 = thu hàng tháng, 3 = thu theo quý... */
    billingCycleMonths: smallint().notNull().default(1),
    /** Số người ở, dùng cho dịch vụ tính theo đầu người. */
    occupants: smallint().notNull().default(1),
    notes: text(),
    /**
     * Khóa khó đoán của trang người thuê /r/<token> (hóa đơn, công nợ của hợp đồng).
     * null = chưa tạo hoặc đã tắt. Đổi giá trị thì link cũ hết hiệu lực.
     */
    portalToken: text().unique(),
    ...timestamps,
  },
  (t) => [
    unique().on(t.tenantId, t.id),
    unique().on(t.tenantId, t.code),
    // A room can have only one active contract at a time.
    uniqueIndex("contracts_one_active_per_room").on(t.roomId).where(sql`status = 'active'`),
    foreignKey({
      name: "contracts_room_fk",
      columns: [t.tenantId, t.roomId],
      foreignColumns: [rooms.tenantId, rooms.id],
    }),
    check("contracts_amounts_positive", sql`rent_amount >= 0 and deposit_amount >= 0`),
    check("contracts_dates_order", sql`end_date is null or end_date >= start_date`),
    tenantIsolation("contracts"),
  ],
);

/** Những người cùng ở trong một hợp đồng. */
export const contractMembers = pgTable(
  "contract_members",
  {
    id: id(),
    tenantId: tenantId(),
    contractId: uuid().notNull(),
    renterId: uuid().notNull(),
    isPrimary: boolean().notNull().default(false),
    joinedOn: date(),
    leftOn: date(),
    ...timestamps,
  },
  (t) => [
    unique().on(t.contractId, t.renterId),
    index().on(t.renterId),
    foreignKey({
      name: "contract_members_contract_fk",
      columns: [t.tenantId, t.contractId],
      foreignColumns: [contracts.tenantId, contracts.id],
    }).onDelete("cascade"),
    foreignKey({
      name: "contract_members_renter_fk",
      columns: [t.tenantId, t.renterId],
      foreignColumns: [renters.tenantId, renters.id],
    }),
    tenantIsolation("contract_members"),
  ],
);

/** Dịch vụ áp dụng cho hợp đồng, với giá thỏa thuận riêng nếu có. */
export const contractServices = pgTable(
  "contract_services",
  {
    id: id(),
    tenantId: tenantId(),
    contractId: uuid().notNull(),
    serviceId: uuid().notNull(),
    /** null = dùng giá trong bảng giá của nhà. */
    unitPriceOverride: money(),
    /** Số lượng cho dịch vụ per_unit (vd: 2 xe). */
    quantity: smallint().notNull().default(1),
    ...timestamps,
  },
  (t) => [
    unique().on(t.contractId, t.serviceId),
    foreignKey({
      name: "contract_services_contract_fk",
      columns: [t.tenantId, t.contractId],
      foreignColumns: [contracts.tenantId, contracts.id],
    }).onDelete("cascade"),
    foreignKey({
      name: "contract_services_service_fk",
      columns: [t.tenantId, t.serviceId],
      foreignColumns: [services.tenantId, services.id],
    }),
    tenantIsolation("contract_services"),
  ],
);
