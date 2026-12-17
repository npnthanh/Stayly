import { formatDay } from "@/lib/time";
import { TENANT_STATUS, type TenantStatus } from "@/lib/workspace-status";

const statusLabel = (s: unknown) => (typeof s === "string" && s in TENANT_STATUS ? TENANT_STATUS[s as TenantStatus].label : "—");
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
    case "admin.grant":
      return `Cấp quyền quản trị cho ${d.email}`;
    case "admin.revoke":
      return `Thu hồi quyền quản trị của ${d.email}`;
    default:
      return action;
  }
}
