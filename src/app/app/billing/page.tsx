import type { Metadata } from "next";
import { Suspense } from "react";
import { switchToFreePlan } from "@/app/actions/subscription";
import { CopyButton } from "@/components/copy-button";
import { Card, CardHeader, InfoList, PageHeader, PanelSkeleton, TenantBadge } from "@/components/ui";
import { requireWorkspaceForBilling } from "@/lib/auth/dal";
import { formatVnd } from "@/lib/money";
import { vietQrImageUrl } from "@/lib/payments/reference";
import { staylyBank } from "@/lib/subscription/billing";
import { billingOverview } from "@/lib/subscription/queries";
import { TERMS, lockDate, termPrice } from "@/lib/subscription/rules";
import { formatDay } from "@/lib/time";
import { isBillingLocked } from "@/lib/workspace-status";
import { ActionButton } from "../invoices/invoice-tools";
import { AutoRefresh, OrderForm } from "./billing-forms";

export const metadata: Metadata = { title: "Gói dịch vụ · Stayly" };

export default function BillingPage() {
  return (
    <>
      <PageHeader title="Gói dịch vụ" description="Gói Stayly của workspace này và gia hạn bằng chuyển khoản." />
      <Suspense fallback={<PanelSkeleton rows={5} />}>
        <Billing />
      </Suspense>
    </>
  );
}

async function Billing() {
  const { workspace } = await requireWorkspaceForBilling();
  const isOwner = workspace.role === "owner";
  const { tenant: t, roomCount, plans, pending, paid } = await billingOverview(workspace.id);
  const bank = staylyBank();
  const now = new Date();
  const end = t.paidUntil ?? t.trialEndsAt;
  const lock = lockDate(t);
  const free = plans.find((p) => p.code === "free");

  const statusNote =
    isBillingLocked({ status: t.status, suspendReason: t.suspendReason })
      ? "Workspace đang tạm khóa vì chưa gia hạn. Dữ liệu vẫn còn nguyên; gia hạn là mở lại ngay."
      : t.status === "past_due"
        ? `Đã hết hạn. Bạn vẫn dùng được tới ${formatDay(lock)}, sau đó workspace bị khóa cho tới khi gia hạn.`
        : t.status === "trialing"
          ? `Đang dùng thử tới ${formatDay(t.trialEndsAt)}. Trả tiền sớm không mất ngày dùng thử: gói tính tiếp từ ngày đó.`
          : t.paidUntil
            ? `Đã trả tới hết ngày ${formatDay(t.paidUntil)}. Gia hạn sớm thì cộng nối tiếp.`
            : t.priceMonthly
              ? "Gói do Stayly cấp, không có hạn."
              : "Gói miễn phí, không có hạn.";

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardHeader title="Gói hiện tại" />
        <div className="flex flex-col gap-4 p-5">
          <InfoList
            items={[
              { label: "Gói", value: t.planName ?? "Chưa có" },
              { label: "Trạng thái", value: <TenantBadge status={t.status} /> },
              { label: "Số phòng", value: t.maxRooms != null ? `${roomCount} / ${t.maxRooms}` : `${roomCount} (không giới hạn)` },
              ...(end ? [{ label: t.paidUntil ? "Hết hạn" : "Hết dùng thử", value: formatDay(end) }] : []),
            ]}
          />
          <p className={`rounded-xl px-4 py-3 text-sm ${t.status === "past_due" || t.status === "suspended" ? "bg-[#FDE6DC] text-[#8A3617]" : "bg-[#F5F2FC] text-[#4C466B]"}`}>
            {statusNote}
          </p>
        </div>
      </Card>

      {!isOwner ? (
        <Card className="p-5 text-sm text-[#4C466B]">Chỉ chủ trọ gia hạn hoặc đổi gói được.</Card>
      ) : !bank ? (
        <Card className="p-5 text-sm text-[#4C466B]">Stayly chưa mở thanh toán chuyển khoản. Liên hệ Stayly để gia hạn.</Card>
      ) : (
        <>
          {pending ? (
            <Card>
              <AutoRefresh />
              <CardHeader
                title="Chờ chuyển khoản"
                description={`Gói ${pending.planName} · ${pending.months} tháng. Chuyển xong, trang tự cập nhật sau vài giây.`}
              />
              <div className="flex flex-col gap-5 p-5 sm:flex-row">
                {/* eslint-disable-next-line @next/next/no-img-element -- remote VietQR image, no optimization needed */}
                <img
                  src={vietQrImageUrl({ ...bank, amount: pending.amount, paymentRef: pending.code })}
                  alt={`Mã VietQR chuyển ${formatVnd(pending.amount)} cho Stayly, nội dung ${pending.code}`}
                  width={240}
                  height={240}
                  className="size-60 shrink-0 self-center rounded-xl border border-[#E4DDF5] bg-white"
                />
                <div className="flex min-w-0 flex-1 flex-col gap-3 text-sm">
                  <InfoList
                    items={[
                      { label: "Số tiền", value: <strong className="tabular-nums">{formatVnd(pending.amount)}</strong> },
                      { label: "Nội dung", value: <span className="flex flex-wrap items-center gap-2"><code className="rounded bg-[#F5F2FC] px-2 py-0.5 font-semibold">{pending.code}</code><CopyButton text={pending.code}>Sao chép</CopyButton></span> },
                      { label: "Ngân hàng", value: bank.bankName },
                      { label: "Số tài khoản", value: <span className="flex flex-wrap items-center gap-2">{bank.accountNumber}<CopyButton text={bank.accountNumber}>Sao chép</CopyButton></span> },
                      { label: "Chủ tài khoản", value: bank.accountName },
                    ]}
                  />
                  <p className="text-xs text-[#6C668A]">
                    Nhớ giữ đúng nội dung <strong>{pending.code}</strong> để Stayly tự nhận ra. Chuyển nhầm hay thiếu, Stayly sẽ xử lý tay; liên hệ nếu sau 1 ngày chưa được gia hạn.
                  </p>
                </div>
              </div>
            </Card>
          ) : null}

          <Card>
            <CardHeader title={pending ? "Đổi gói hoặc số tháng" : "Gia hạn hoặc đổi gói"} />
            <div className="p-5">
              <OrderForm
                plans={plans
                  .filter((p) => p.priceMonthly > 0)
                  .map((p) => ({
                    id: p.id,
                    name: p.name,
                    maxRooms: p.maxRooms,
                    priceMonthly: p.priceMonthly,
                    disabledReason: p.maxRooms !== null && roomCount > p.maxRooms ? `Đang có ${roomCount} phòng, vượt giới hạn` : null,
                  }))}
                terms={TERMS.map((x) => ({ months: x.months, label: x.label, discount: x.discount }))}
                prices={Object.fromEntries(plans.map((p) => [p.id, Object.fromEntries(TERMS.map((x) => [x.months, termPrice(p.priceMonthly, x.months)]))]))}
                defaultPlanId={t.planId}
                hasPending={pending !== null}
              />
              <p className="mt-4 text-xs text-[#6C668A]">
                Đổi sang gói khác khi còn hạn: số ngày còn lại được quy đổi theo giá gói mới, không mất tiền.
              </p>
            </div>
          </Card>

          {free && t.planCode !== "free" && (free.maxRooms === null || roomCount <= free.maxRooms) ? (
            <Card className="flex flex-col gap-3 p-5 text-sm text-[#4C466B] sm:flex-row sm:items-center sm:justify-between">
              <p>
                Ít phòng? Gói <strong>Miễn phí</strong> cho tối đa {free.maxRooms} phòng, không cần trả tiền.
                {t.paidUntil && t.paidUntil > now ? " Thời gian đã trả còn lại sẽ bị bỏ." : ""}
              </p>
              <ActionButton action={switchToFreePlan} pendingText="Đang đổi…" confirm="Chuyển sang gói Miễn phí?">
                Dùng gói Miễn phí
              </ActionButton>
            </Card>
          ) : null}
        </>
      )}

      {paid.length ? (
        <Card>
          <CardHeader title="Đã thanh toán" />
          <ul className="divide-y divide-[#EDE8F8] text-sm">
            {paid.map((o) => (
              <li key={o.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3">
                <span>
                  <span className="font-medium text-[#1E1B3A]">{o.planName}</span> · {o.months} tháng
                  <span className="block text-xs text-[#6C668A]">
                    Trả ngày {formatDay(o.paidAt)} · dùng tới {formatDay(o.periodEnd)} · mã {o.code}
                  </span>
                </span>
                <span className="font-semibold tabular-nums text-[#1E1B3A]">{formatVnd(o.amount)}</span>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}
    </div>
  );
}
