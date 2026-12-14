import {
  foreignKey,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { id, money, tenantIsolation, timestamps } from "./_shared";
import { invoices } from "./billing";
import { renters } from "./contracts";
import { tenantId } from "./platform";

/** manual_link = chủ trọ tự chia sẻ link hóa đơn qua Zalo cá nhân (kênh miễn phí cho MVP). */
export const notificationChannel = pgEnum("notification_channel", ["zns", "zalo_oa", "sms", "email", "manual_link"]);

export const notificationStatus = pgEnum("notification_status", [
  "queued",
  "sent",
  "delivered",
  "failed",
  "cancelled",
]);

/** Mọi tin nhắn đã/sắp gửi cho người thuê, kèm chi phí để đối soát với Zalo. */
export const notifications = pgTable(
  "notifications",
  {
    id: id(),
    tenantId: tenantId(),
    channel: notificationChannel().notNull(),
    invoiceId: uuid(),
    renterId: uuid(),
    /** Mã template ZNS đã được Zalo duyệt, vd "invoice_issued", "payment_reminder". */
    templateCode: text().notNull(),
    recipient: text().notNull(), // số điện thoại / zalo user id / email
    payload: jsonb(),
    status: notificationStatus().notNull().default("queued"),
    providerMessageId: text(),
    cost: money(),
    attempts: integer().notNull().default(0),
    error: text(),
    scheduledAt: timestamp({ withTimezone: true }),
    sentAt: timestamp({ withTimezone: true }),
    ...timestamps,
  },
  (t) => [
    index().on(t.tenantId, t.status),
    index().on(t.invoiceId),
    foreignKey({
      name: "notifications_invoice_fk",
      columns: [t.tenantId, t.invoiceId],
      foreignColumns: [invoices.tenantId, invoices.id],
    }),
    foreignKey({
      name: "notifications_renter_fk",
      columns: [t.tenantId, t.renterId],
      foreignColumns: [renters.tenantId, renters.id],
    }),
    tenantIsolation("notifications"),
  ],
);
