/** Labels for a workspace's (tenant's) status, shared by the admin area and the app. */

export const TENANT_STATUS = {
  trialing: { label: "Dùng thử", tone: "bg-sky-50 text-sky-800 ring-sky-600/20" },
  active: { label: "Đang hoạt động", tone: "bg-emerald-50 text-emerald-800 ring-emerald-600/20" },
  past_due: { label: "Quá hạn thanh toán", tone: "bg-amber-50 text-amber-800 ring-amber-600/20" },
  suspended: { label: "Tạm khóa", tone: "bg-red-50 text-red-700 ring-red-600/20" },
  cancelled: { label: "Đã hủy", tone: "bg-zinc-100 text-zinc-700 ring-zinc-500/20" },
} as const;

export type TenantStatus = keyof typeof TENANT_STATUS;

export const TENANT_STATUSES = ["trialing", "active", "past_due", "suspended", "cancelled"] as const satisfies readonly TenantStatus[];

/** Members cannot open a workspace in these states; its public invoice links keep working. */
export function isLocked(status: TenantStatus): boolean {
  return status === "suspended" || status === "cancelled";
}

/** Locked by the billing job for non-payment: paying unlocks it, and its owner can still reach /app/billing. */
export function isBillingLocked(w: { status: TenantStatus; suspendReason: string | null }): boolean {
  return w.status === "suspended" && w.suspendReason === "billing";
}
