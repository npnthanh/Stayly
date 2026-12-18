import { count, desc, eq } from "drizzle-orm";
import type { Metadata } from "next";
import { Suspense } from "react";
import { bankAccounts, plans, rooms, tenants } from "@/db/schema";
import { Card, CardHeader, InfoList, PageHeader, PanelSkeleton, TenantBadge } from "@/components/ui";
import { requireWorkspace, tenantQuery } from "@/lib/auth/dal";
import { formatDay } from "@/lib/time";
import { BankAccountForm, InvoiceSettingsForm } from "./settings-forms";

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
  const { bank, settings, plan, roomCount } = await tenantQuery(async (tx) => {
    const [[b], [t], [r]] = await Promise.all([
      tx
        .select({ bankBin: bankAccounts.bankBin, bankName: bankAccounts.bankName, accountNumber: bankAccounts.accountNumber, accountName: bankAccounts.accountName })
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
    ]);
    return { bank: b ?? null, settings: t?.settings ?? {}, plan: t, roomCount: r.n };
  });

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardHeader title="Gói dịch vụ" description="Liên hệ Stayly để đổi gói." />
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
