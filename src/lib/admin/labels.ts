import { formatVnd } from "@/lib/money";
import { formatDay } from "@/lib/time";
import { TENANT_STATUS, type TenantStatus } from "@/lib/workspace-status";

const statusLabel = (s: unknown) => (typeof s === "string" && s in TENANT_STATUS ? TENANT_STATUS[s as TenantStatus].label : "—");
const money = (v: unknown) => (typeof v === "number" ? formatVnd(v) : "—");
const day = (iso: unknown) => (typeof iso === "string" ? formatDay(new Date(iso)) : "—");

/** One line describing a platform_audit_logs entry. */
export function describeAdminAction(action: string, data: unknown): string {
  const d = (data ?? {}) as Record<string, unknown>;
  switch (action) {
    case "tenant.change_plan":
      return `Đổi gói: ${d.from ?? "chưa có"} → ${d.to}`;
    case "tenant.change_status":
      return `Đổi trạng thái: ${statusLabel(d.from)} → ${statusLabel(d.to)}${d.reason ? `. Lý do: ${d.reason}` : ""}`;
    case "tenant.extend_trial":
      return `Gia hạn dùng thử ${d.days} ngày, tới ${day(d.to)}`;
    case "billing.order_paid":
      return `Thanh toán gói ${d.plan} ${d.months} tháng (${money(d.amount)}, ${d.via === "manual" ? "xác nhận tay" : "SePay"}), dùng tới ${day(d.until)}`;
    case "billing.switch_free":
      return "Chuyển về gói miễn phí";
    case "billing.past_due":
      return "Hết hạn, bắt đầu 7 ngày gia hạn";
    case "billing.suspended":
      return "Tự khóa vì chưa gia hạn";
    case "billing.transfer_dismissed":
      return `Bỏ qua khoản chuyển ${money(d.amount)}${d.note ? `: ${d.note}` : ""}`;
    case "admin.grant":
      return `Cấp quyền quản trị cho ${d.email}`;
    case "admin.revoke":
      return `Thu hồi quyền quản trị của ${d.email}`;
    default:
      return action;
  }
}
