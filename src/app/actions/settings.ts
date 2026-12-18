"use server";

import { and, eq } from "drizzle-orm";
import { refresh } from "next/cache";
import { z } from "zod";
import { bankAccounts, tenants } from "@/db/schema";
import { requireRole, tenantQuery } from "@/lib/auth/dal";
import { audit } from "@/lib/audit";
import { invalid, read } from "@/lib/form-fields";
import { formValues } from "@/lib/forms";
import { bankByBin, normalizeAccountName, normalizeAccountNumber } from "@/lib/payments/banks";
import type { FormState } from "./form-state";

const bankSchema = z.object({
  bankBin: z.string().refine((v) => bankByBin(v) !== null, "Chọn ngân hàng."),
  accountNumber: z.string().transform((v, ctx) => {
    const n = normalizeAccountNumber(v);
    if (!n) {
      ctx.addIssue({ code: "custom", message: "Số tài khoản gồm 6 đến 19 chữ số." });
      return z.NEVER;
    }
    return n;
  }),
  accountName: z
    .string()
    .transform(normalizeAccountName)
    .refine((v) => v.length >= 3 && v.length <= 50, "Nhập tên chủ tài khoản như trên thẻ ngân hàng."),
});

/** The account renters pay into. Only the owner may change where money goes. */
export async function saveBankAccount(_prev: FormState, formData: FormData): Promise<FormState> {
  const { session, workspace } = await requireRole("owner");
  const parsed = bankSchema.safeParse(read(formData, ["bankBin", "accountNumber", "accountName"]));
  if (!parsed.success) return invalid(parsed.error, formData);
  const values = { ...parsed.data, bankName: bankByBin(parsed.data.bankBin)!.name };

  await tenantQuery(async (tx) => {
    const [current] = await tx
      .select({ id: bankAccounts.id })
      .from(bankAccounts)
      .where(and(eq(bankAccounts.isDefault, true)))
      .for("update");
    if (current) {
      await tx.update(bankAccounts).set({ ...values, isActive: true }).where(eq(bankAccounts.id, current.id));
    } else {
      await tx.insert(bankAccounts).values({ tenantId: workspace.id, provider: "manual", isDefault: true, ...values });
    }
    // Where money is sent is the kind of change an owner wants a trail of.
    await audit(tx, {
      tenantId: workspace.id,
      actorUserId: session.user.id,
      action: "bank_account.save",
      entity: "bank_account",
      data: { bankName: values.bankName, accountLast4: values.accountNumber.slice(-4) },
    });
  });
  refresh();
  return { message: "Đã lưu tài khoản nhận tiền. Mã QR trên hóa đơn dùng tài khoản này." };
}

const ROUNDING = ["1", "500", "1000"] as const;
const AUTO = ["off", "draft", "issue"] as const;

export async function saveInvoiceSettings(_prev: FormState, formData: FormData): Promise<FormState> {
  const { session, workspace } = await requireRole("owner");
  const step = z.enum(ROUNDING).safeParse(formData.get("roundingStep"));
  const auto = z.enum(AUTO).safeParse(formData.get("autoInvoice"));
  if (!step.success || !auto.success) {
    return {
      fieldErrors: {
        ...(step.success ? {} : { roundingStep: "Chọn cách làm tròn." }),
        ...(auto.success ? {} : { autoInvoice: "Chọn cách tạo hóa đơn." }),
      },
      values: formValues(formData),
    };
  }
  const next = { invoiceRoundingStep: Number(step.data), autoInvoice: auto.data };

  await tenantQuery(async (tx) => {
    const [t] = await tx.select({ settings: tenants.settings }).from(tenants).where(eq(tenants.id, workspace.id)).for("update");
    await tx
      .update(tenants)
      .set({ settings: { ...t?.settings, ...next } })
      .where(eq(tenants.id, workspace.id));
    await audit(tx, {
      tenantId: workspace.id,
      actorUserId: session.user.id,
      action: "settings.invoice",
      entity: "tenant",
      entityId: workspace.id,
      data: next,
    });
  });
  refresh();
  return { message: "Đã lưu. Áp dụng cho hóa đơn tạo hoặc tính lại từ giờ." };
}
