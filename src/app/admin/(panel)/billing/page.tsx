import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { confirmOrder } from "@/app/actions/admin-billing";
import { InlineActionButton } from "@/components/modal";
import { Card, CardHeader, PageHeader, PanelSkeleton } from "@/components/ui";
import { adminBilling } from "@/lib/admin/billing-queries";
import { formatVnd } from "@/lib/money";
import { formatDateTime, formatDay } from "@/lib/time";
import { ApplyTransferForm, IgnoreTransferForm } from "./transfer-forms";

export const metadata: Metadata = { title: "Thanh toán gói · Quản trị Stayly" };

export default function AdminBillingPage() {
  return (
    <>
      <PageHeader
        title="Thanh toán gói"
        description="Tiền chủ trọ chuyển vào tài khoản Stayly. Khoản ghi đúng mã STY… và đủ tiền được gia hạn tự động; các khoản còn lại chờ xử lý ở đây."
      />
      <Suspense fallback={<PanelSkeleton rows={6} />}>
        <Billing />
      </Suspense>
    </>
  );
}

const muted = "text-xs text-[#6C668A]";
const empty = "px-5 py-6 text-sm text-[#6C668A]";

async function Billing() {
  const { pending, paid, transfers } = await adminBilling();
  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardHeader
          title="Khoản tiền cần xử lý"
          description="Không ghi mã đơn, ghi sai mã, hoặc chuyển thiếu."
        />
        {transfers.length === 0 ? (
          <p className={empty}>Không có khoản nào.</p>
        ) : (
          <ul className="divide-y divide-[#F0ECFA]">
            {transfers.map((p) => (
              <li key={p.id} className="flex flex-col gap-3 px-5 py-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="font-semibold text-[#1E1B3A]">
                    {formatVnd(p.amount)}
                    {p.status === "underpaid" && p.orderAmount !== null ? (
                      <span className="ml-2 rounded-full bg-[#FDE6DC] px-2 py-0.5 text-xs font-medium text-[#8A3617]">
                        Thiếu {formatVnd(p.orderAmount - p.amount)} cho đơn{" "}
                        {p.orderCode}
                        {p.orderStatus === "paid"
                          ? " (đơn đã trả bằng khoản khác)"
                          : ""}
                      </span>
                    ) : null}
                  </p>
                  <p className={muted}>{formatDateTime(p.paidAt)}</p>
                </div>
                <p className="text-sm break-words text-[#4C466B]">
                  Nội dung: {p.content || "—"}
                </p>
                <div className="grid gap-3 lg:grid-cols-2">
                  <ApplyTransferForm
                    paymentId={p.id}
                    suggested={p.orderStatus === "paid" ? null : p.orderCode}
                  />
                  <IgnoreTransferForm paymentId={p.id} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card>
        <CardHeader
          title="Đơn chờ thanh toán"
          description="Xác nhận tay khi chủ trọ trả tiền mặt hoặc SePay không báo về."
        />
        {pending.length === 0 ? (
          <p className={empty}>Không có đơn nào đang chờ.</p>
        ) : (
          <ul className="divide-y divide-[#F0ECFA]">
            {pending.map((o) => (
              <li
                key={o.id}
                className="flex flex-col gap-2 px-5 py-3.5 text-sm sm:flex-row sm:items-center sm:justify-between sm:gap-6"
              >
                <div className="min-w-0">
                  <p className="font-medium text-[#1E1B3A]">
                    <span className="font-mono">{o.code}</span> · {o.planName}{" "}
                    {o.months} tháng · {formatVnd(o.amount)}
                  </p>
                  <p className={muted}>
                    <Link
                      href={`/admin/workspaces/${o.tenantId}`}
                      className="font-medium text-[#3B74E8] hover:underline"
                    >
                      {o.tenantName}
                    </Link>{" "}
                    · tạo {formatDateTime(o.createdAt)}
                  </p>
                </div>
                <InlineActionButton
                  action={confirmOrder.bind(null, o.id)}
                  variant="secondary"
                  size="sm"
                  pendingText="Đang xác nhận…"
                  confirm={`Xác nhận đã nhận ${formatVnd(o.amount)} cho đơn ${o.code}? Workspace sẽ được gia hạn ngay.`}
                >
                  Xác nhận đã nhận tiền
                </InlineActionButton>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card>
        <CardHeader title="Đã thanh toán gần đây" />
        {paid.length === 0 ? (
          <p className={empty}>Chưa có đơn nào.</p>
        ) : (
          <ul className="divide-y divide-[#F0ECFA]">
            {paid.map((o) => (
              <li
                key={o.id}
                className="flex flex-col gap-1 px-5 py-3.5 text-sm sm:flex-row sm:items-center sm:justify-between sm:gap-6"
              >
                <div className="min-w-0">
                  <p className="font-medium text-[#1E1B3A]">
                    <span className="font-mono">{o.code}</span> · {o.planName}{" "}
                    {o.months} tháng · {formatVnd(o.amount)}
                  </p>
                  <Link
                    href={`/admin/workspaces/${o.tenantId}`}
                    className="text-xs font-medium text-[#3B74E8] hover:underline"
                  >
                    {o.tenantName}
                  </Link>
                </div>
                <p className={`shrink-0 ${muted}`}>
                  {o.paidAt ? formatDateTime(o.paidAt) : "—"} ·{" "}
                  {o.paidVia === "manual" ? "xác nhận tay" : "SePay"}
                  {o.periodEnd ? ` · tới ${formatDay(o.periodEnd)}` : ""}
                </p>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
