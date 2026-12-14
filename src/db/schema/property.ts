import {
  boolean,
  foreignKey,
  index,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  smallint,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";
import { id, money, tenantIsolation, timestamps } from "./_shared";
import { tenantId } from "./platform";

export const roomStatus = pgEnum("room_status", ["vacant", "occupied", "reserved", "maintenance"]);

export const serviceKind = pgEnum("service_kind", ["electricity", "water", "internet", "parking", "other"]);

/**
 * metered        : (chỉ số mới - cũ) × đơn giá
 * metered_tiered : (chỉ số mới - cũ) tính theo bậc thang (tiers)
 * per_person     : đơn giá × số người ở
 * per_room       : đơn giá cố định mỗi phòng
 * per_unit       : đơn giá × số lượng khai báo trong hợp đồng (vd: 2 xe máy)
 */
export const serviceCalcMethod = pgEnum("service_calc_method", [
  "metered",
  "metered_tiered",
  "per_person",
  "per_room",
  "per_unit",
]);

/** Một nhà / dãy trọ / tòa nhà. */
export const properties = pgTable(
  "properties",
  {
    id: id(),
    tenantId: tenantId(),
    name: text().notNull(),
    address: text(),
    /** Ngày chốt số điện nước và lập hóa đơn trong tháng (1-28). */
    billingDay: smallint().notNull().default(1),
    /** Số ngày được trả chậm sau ngày lập hóa đơn. */
    paymentDueDays: smallint().notNull().default(5),
    notes: text(),
    archivedAt: timestamp({ withTimezone: true }),
    ...timestamps,
  },
  (t) => [
    // Lets child tables use (tenant_id, property_id) foreign keys, so a row can never
    // point at another tenant's data, even though FK checks ignore RLS.
    unique().on(t.tenantId, t.id),
    tenantIsolation("properties"),
  ],
);

export const rooms = pgTable(
  "rooms",
  {
    id: id(),
    tenantId: tenantId(),
    propertyId: uuid().notNull(),
    code: text().notNull(), // "P101", "A2"...
    floor: smallint(),
    areaM2: numeric({ precision: 6, scale: 2, mode: "number" }),
    baseRent: money().notNull(),
    maxOccupants: smallint(),
    status: roomStatus().notNull().default("vacant"),
    notes: text(),
    ...timestamps,
  },
  (t) => [
    unique().on(t.tenantId, t.id),
    unique().on(t.propertyId, t.code),
    foreignKey({
      name: "rooms_property_fk",
      columns: [t.tenantId, t.propertyId],
      foreignColumns: [properties.tenantId, properties.id],
    }).onDelete("cascade"),
    tenantIsolation("rooms"),
  ],
);

export type PriceTier = {
  /** Cumulative upper bound of the tier in units (kWh, m³); null = no limit. */
  upTo: number | null;
  price: number;
};

/** Bảng giá dịch vụ của một nhà. Có thể ghi đè giá theo từng hợp đồng (contract_services). */
export const services = pgTable(
  "services",
  {
    id: id(),
    tenantId: tenantId(),
    propertyId: uuid().notNull(),
    name: text().notNull(),
    kind: serviceKind().notNull(),
    calcMethod: serviceCalcMethod().notNull(),
    unitName: text().notNull(), // "kWh", "m³", "người", "tháng", "xe"
    unitPrice: money().notNull().default(0),
    tiers: jsonb().$type<PriceTier[]>(),
    /** Tự thêm vào hợp đồng mới. */
    isDefault: boolean().notNull().default(true),
    isActive: boolean().notNull().default(true),
    sortOrder: smallint().notNull().default(0),
    ...timestamps,
  },
  (t) => [
    unique().on(t.tenantId, t.id),
    index().on(t.propertyId),
    foreignKey({
      name: "services_property_fk",
      columns: [t.tenantId, t.propertyId],
      foreignColumns: [properties.tenantId, properties.id],
    }).onDelete("cascade"),
    tenantIsolation("services"),
  ],
);
