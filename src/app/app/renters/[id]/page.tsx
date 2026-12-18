import { Pencil } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { FormModalButton } from "@/components/modal";
import { Card, CardHeader, ContractBadge, InfoList, PageHeader, PanelSkeleton } from "@/components/ui";
import { requireWorkspace } from "@/lib/auth/dal";
import { getRenter } from "@/lib/contracts/queries";
import { formatDate, maskIdNumber } from "@/lib/renters/normalize";
import { formatDateTime } from "@/lib/time";
import { canStoreIdNumbers } from "@/lib/renters/pii";
import { IdNumberReveal, RenterEditForm } from "./renter-forms";

export const metadata: Metadata = { title: "Người thuê · Stayly" };

export default function RenterPage({ params }: PageProps<"/app/renters/[id]">) {
  return (
    <Suspense fallback={<PanelSkeleton rows={6} />}>
      <RenterDetail params={params} />
    </Suspense>
  );
}

async function RenterDetail({ params }: { params: Promise<{ id: string }> }) {
  const { workspace } = await requireWorkspace();
  const { renter: r, history } = await getRenter((await params).id);
  const canEdit = workspace.role !== "staff";
  const masked = maskIdNumber(r.idNumberLast4);

  return (
    <>
      <PageHeader
        title={r.fullName}
        back={{ href: "/app/renters", label: "Người thuê" }}
        actions={
          canEdit ? (
            <FormModalButton
              variant="secondary"
              title={`Sửa thông tin · ${r.fullName}`}
              description="Cập nhật số điện thoại, CCCD, địa chỉ thường trú và ghi chú."
              trigger={
                <>
                  <Pencil className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                  <span>Sửa thông tin</span>
                </>
              }
            >
              <RenterEditForm
                renterId={r.id}
                defaults={{
                  // Pick fields explicitly: the encrypted CCCD must not reach the client.
                  fullName: r.fullName,
                  phone: r.phone,
                  dateOfBirth: r.dateOfBirth,
                  idIssuedDate: r.idIssuedDate,
                  permanentAddress: r.permanentAddress,
                  email: r.email,
                  notes: r.notes,
                }}
                idNumberMasked={masked}
                canStoreIdNumber={canStoreIdNumbers()}
              />
            </FormModalButton>
          ) : null
        }
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="flex flex-col gap-6 lg:col-span-2">
          <Card>
            <CardHeader title="Thông tin" />
            <div className="p-5">
              <InfoList
                items={[
                  { label: "Điện thoại", value: r.phone ?? "—" },
                  {
                    label: "Số CCCD",
                    value: !masked ? "—" : r.idNumberEncrypted && canEdit ? <IdNumberReveal renterId={r.id} masked={masked} /> : masked,
                  },
                  ...(masked
                    ? [
                        {
                          label: "Đồng ý lưu CCCD",
                          value: r.idConsentAt ? `Đã xác nhận ${formatDateTime(r.idConsentAt)}` : "Chưa xác nhận (nhập trước khi có quy định này)",
                        },
                      ]
                    : []),
                  { label: "Ngày cấp", value: r.idIssuedDate ? formatDate(r.idIssuedDate) : "—" },
                  { label: "Ngày sinh", value: r.dateOfBirth ? formatDate(r.dateOfBirth) : "—" },
                  { label: "Thường trú", value: r.permanentAddress ?? "—" },
                  { label: "Email", value: r.email ?? "—" },
                ]}
              />
              {r.notes ? <p className="mt-4 whitespace-pre-line rounded-lg bg-zinc-50 p-3 text-sm text-zinc-700">{r.notes}</p> : null}
            </div>
          </Card>
        </div>

        <Card className="self-start">
          <CardHeader title="Hợp đồng" />
          {history.length === 0 ? (
            <p className="p-5 text-sm text-zinc-500">Chưa có hợp đồng nào.</p>
          ) : (
            <ul className="divide-y divide-zinc-100">
              {history.map((h) => (
                <li key={h.contractId} className="px-5 py-3 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <Link href={`/app/contracts/${h.contractId}`} className="font-mono text-xs font-semibold text-[#3B74E8] hover:text-[#2B244D] hover:underline">
                      {h.code}
                    </Link>
                    <ContractBadge status={h.status} />
                  </div>
                  <p className="mt-0.5 text-zinc-500">
                    Phòng {h.roomCode} · {h.propertyName}
                    {h.isPrimary ? " · đứng tên" : ""}
                  </p>
                  <p className="tabular-nums text-zinc-500">
                    {formatDate(h.startDate)}
                    {h.moveOutDate ? ` → ${formatDate(h.moveOutDate)}` : ""}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
