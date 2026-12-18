import { and, count, desc, eq, isNotNull, sql } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { createSepayUrl, disconnectSepay } from "@/app/actions/settings";
import { CopyButton } from "@/components/copy-button";
import { bankAccounts, payments, plans, rooms, tenants } from "@/db/schema";
import { env } from "@/env";
import { Card, CardHeader, InfoList, PageHeader, PanelSkeleton, TenantBadge } from "@/components/ui";
import { requireWorkspace, tenantQuery } from "@/lib/auth/dal";
import { formatDateTime, formatDay } from "@/lib/time";
import { ActionButton } from "../invoices/invoice-tools";
import { BankAccountForm, InvoiceSettingsForm, SepaySecretForm } from "./settings-forms";

export const metadata: Metadata = { title: "Cài đặt · Stayly" };

const AUTO_LABEL = { off: "tắt", draft: "tạo nháp", issue: "tạo và phát hành luôn" } as const;

export default function SettingsPage() {
  return (
    <>
      <PageHeader title="Cài đặt" />
      <Suspense fallback={<PanelSkeleton rows={4} />}>
        <Settings />
      </Suspense>
    </>
  );
}

async function Settings() {
  const { workspace } = await requireWorkspace();
  const isOwner = workspace.role === "owner";
  const { bank, settings, plan, roomCount, lastBankPayment } = await tenantQuery(async (tx) => {
    const [[b], [t], [r], [lp]] = await Promise.all([
      tx
        .select({
          bankBin: bankAccounts.bankBin,
          bankName: bankAccounts.bankName,
          accountNumber: bankAccounts.accountNumber,
          accountName: bankAccounts.accountName,
          provider: bankAccounts.provider,
          hookToken: bankAccounts.providerAccountId,
          hasSecret: sql<boolean>`${bankAccounts.webhookSecretEncrypted} is not null`,
        })
        .from(bankAccounts)
        .where(eq(bankAccounts.isActive, true))
        .orderBy(desc(bankAccounts.isDefault))
        .limit(1),
      tx
        .select({ settings: tenants.settings, trialEndsAt: tenants.trialEndsAt, planName: plans.name, maxRooms: plans.maxRooms })
        .from(tenants)
        .leftJoin(plans, eq(plans.id, tenants.planId))
        .where(eq(tenants.id, workspace.id)),
      tx.select({ n: count() }).from(rooms),
      tx
        .select({ at: payments.createdAt })
        .from(payments)
        .where(and(eq(payments.method, "bank_transfer"), isNotNull(payments.providerTxnId)))
        .orderBy(desc(payments.createdAt))
        .limit(1),
    ]);
    return { bank: b ?? null, settings: t?.settings ?? {}, plan: t, roomCount: r.n, lastBankPayment: lp?.at ?? null };
  });

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardHeader
          title="Gói dịch vụ"
          actions={
            <Link href="/app/billing" className="text-sm font-semibold text-[#1D4FA8] hover:underline">
              Gia hạn, đổi gói →
            </Link>
          }
        />
        <div className="p-5">
          <InfoList
            items={[
              { label: "Gói", value: plan?.planName ?? "Chưa có" },
              { label: "Trạng thái", value: <TenantBadge status={workspace.status} /> },
              {
                label: "Số phòng",
                value:
                  plan?.maxRooms != null ? `${roomCount} / ${plan.maxRooms}` : `${roomCount} (không giới hạn)`,
              },
              ...(workspace.status === "trialing" ? [{ label: "Dùng thử tới", value: formatDay(plan?.trialEndsAt) }] : []),
            ]}
          />
        </div>
      </Card>

      <Card>
        <CardHeader
          title="Tài khoản nhận tiền"
          description="Người thuê quét mã VietQR trên hóa đơn để chuyển thẳng vào tài khoản này. Stayly không giữ tiền."
        />
        <div className="p-5">
          {isOwner ? (
            <BankAccountForm current={bank} />
          ) : bank ? (
            <InfoList
              items={[
                { label: "Ngân hàng", value: bank.bankName },
                { label: "Số tài khoản", value: bank.accountNumber },
                { label: "Chủ tài khoản", value: bank.accountName },
              ]}
            />
          ) : (
            <p className="text-sm text-zinc-600">Chưa có. Chỉ chủ trọ thêm được tài khoản nhận tiền.</p>
          )}
        </div>
      </Card>

      <Card>
        <CardHeader
          title="Tự động gạch nợ qua SePay"
          description="SePay báo cho Stayly mỗi khi tài khoản có tiền vào. Khoản chuyển có mã STL… của hóa đơn được gạch nợ ngay; khoản không rõ nằm ở trang Tiền vào để bạn gán tay."
        />
        <div className="p-5 text-sm text-zinc-700">
          <SepaySetup bank={bank} isOwner={isOwner} lastBankPayment={lastBankPayment} />
        </div>
      </Card>

      <Card>
        <CardHeader title="Hóa đơn" />
        <div className="p-5">
          {isOwner ? (
            <InvoiceSettingsForm roundingStep={settings.invoiceRoundingStep ?? 1} autoInvoice={settings.autoInvoice ?? "off"} />
          ) : (
            <p className="text-sm text-zinc-600">
              Làm tròn tổng: {settings.invoiceRoundingStep && settings.invoiceRoundingStep > 1 ? `tới ${settings.invoiceRoundingStep} đ` : "không"}.
              <br />
              Tự tạo hóa đơn hằng tháng: {AUTO_LABEL[settings.autoInvoice ?? "off"]}.
            </p>
          )}
        </div>
      </Card>
    </div>
  );
}

function SepaySetup({
  bank,
  isOwner,
  lastBankPayment,
}: {
  bank: { provider: string; hookToken: string | null; hasSecret: boolean } | null;
  isOwner: boolean;
  lastBankPayment: Date | null;
}) {
  const on = bank?.provider === "sepay" && bank.hookToken;
  const ready = on && bank.hasSecret;
  const status = ready ? (
    <p className="font-medium text-emerald-800">
      Đang bật.{" "}
      {lastBankPayment ? `Lần nhận tiền gần nhất: ${formatDateTime(lastBankPayment)}.` : "Chưa nhận khoản nào."}
    </p>
  ) : on ? (
    <p className="font-medium text-amber-800">Đã tạo URL, còn thiếu khóa xác thực (bước 3).</p>
  ) : (
    <p className="text-zinc-600">Đang tắt.</p>
  );

  if (!isOwner) return status;
  if (!bank) return <p className="text-zinc-600">Thêm tài khoản nhận tiền ở trên trước.</p>;
  if (!on) {
    return (
      <div className="flex flex-col gap-3">
        {status}
        <p>
          Cần một tài khoản SePay (my.sepay.vn) đã liên kết đúng tài khoản ngân hàng ở trên. Bấm nút để lấy URL dán vào SePay.
        </p>
        <div>
          <ActionButton action={createSepayUrl} pendingText="Đang tạo…" variant="primary">
            Bật và lấy URL webhook
          </ActionButton>
        </div>
      </div>
    );
  }

  const url = `${env.APP_URL}/api/webhooks/sepay/${bank.hookToken}`;
  return (
    <div className="flex flex-col gap-4">
      {status}
      <ol className="flex list-decimal flex-col gap-3 pl-5">
        <li>
          URL webhook của bạn:
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <code className="break-all rounded bg-zinc-100 px-2 py-1 text-xs text-zinc-900">{url}</code>
            <CopyButton text={url}>Sao chép URL</CopyButton>
          </div>
        </li>
        <li>
          Trong SePay, vào <strong>Webhooks → Thêm webhook</strong>: sự kiện <strong>Có tiền vào</strong>, chọn đúng tài khoản ngân hàng ở trên,
          dán URL vào ô gọi đến, xác thực <strong>API Key</strong> (hoặc HMAC-SHA256), kiểu dữ liệu <strong>JSON</strong>, bật{" "}
          <strong>tự động gửi lại khi lỗi</strong>. Đừng bật &quot;chỉ gửi khi có mã thanh toán&quot;: khoản không có mã vẫn cần hiện ở trang Tiền vào.
        </li>
        <li>
          Sao chép khóa SePay hiện ra và lưu ở đây:
          <div className="mt-2">
            <SepaySecretForm hasSecret={bank.hasSecret} />
          </div>
        </li>
      </ol>
      <div>
        <ActionButton
          action={disconnectSepay}
          pendingText="Đang tắt…"
          variant="danger"
          confirm="Tắt tự động gạch nợ? URL hiện tại sẽ ngừng hoạt động; bật lại sẽ có URL mới."
        >
          Tắt SePay
        </ActionButton>
      </div>
    </div>
  );
}
