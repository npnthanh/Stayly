import { desc, eq } from "drizzle-orm";
import type { Metadata } from "next";
import { Suspense } from "react";
import { bankAccounts, tenants } from "@/db/schema";
import { Card, CardHeader, InfoList, PageHeader, PanelSkeleton } from "@/components/ui";
import { requireWorkspace, tenantQuery } from "@/lib/auth/dal";
import { BankAccountForm, InvoiceSettingsForm } from "./settings-forms";

export const metadata: Metadata = { title: "Cài đặt · Stayly" };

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
  const { bank, settings } = await tenantQuery(async (tx) => {
    const [[b], [t]] = await Promise.all([
      tx
        .select({ bankBin: bankAccounts.bankBin, bankName: bankAccounts.bankName, accountNumber: bankAccounts.accountNumber, accountName: bankAccounts.accountName })
        .from(bankAccounts)
        .where(eq(bankAccounts.isActive, true))
        .orderBy(desc(bankAccounts.isDefault))
        .limit(1),
      tx.select({ settings: tenants.settings }).from(tenants).where(eq(tenants.id, workspace.id)),
    ]);
    return { bank: b ?? null, settings: t?.settings ?? {} };
  });

  return (
    <div className="flex flex-col gap-6">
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
            <InvoiceSettingsForm roundingStep={settings.invoiceRoundingStep ?? 1} />
          ) : (
            <p className="text-sm text-zinc-600">
              Làm tròn tổng: {settings.invoiceRoundingStep && settings.invoiceRoundingStep > 1 ? `tới ${settings.invoiceRoundingStep} đ` : "không"}.
            </p>
          )}
        </div>
      </Card>
    </div>
  );
}
