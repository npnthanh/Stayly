import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { disablePortalLink, removeMember, setPortalLink } from "@/app/actions/contracts";
import { CopyButton } from "@/components/copy-button";
import { env } from "@/env";
import { portalMessage } from "@/lib/billing/message";
import { ButtonLink, Card, CardHeader, ContractBadge, InfoList, InvoiceBadge, PageHeader, PanelSkeleton } from "@/components/ui";
import { periodLabel } from "@/lib/billing/period";
import { contractInvoices } from "@/lib/billing/queries";
import { requireWorkspace } from "@/lib/auth/dal";
import { getContract, renterOptions } from "@/lib/contracts/queries";
import { formatVnd } from "@/lib/money";
import { CALC_METHOD } from "@/lib/properties/labels";
import { formatDate, maskIdNumber } from "@/lib/renters/normalize";
import { canStoreIdNumbers } from "@/lib/renters/pii";
import { todayInVietnam } from "@/lib/time";
import { ActionButton } from "../../invoices/invoice-tools";
import { AddMemberForm, EndContractForm } from "./contract-actions";

export const metadata: Metadata = { title: "Hợp đồng · Stayly" };

export default function ContractPage({ params }: PageProps<"/app/contracts/[id]">) {
  return (
    <Suspense fallback={<PanelSkeleton rows={6} />}>
      <ContractDetail params={params} />
    </Suspense>
  );
}

async function ContractDetail({ params }: { params: Promise<{ id: string }> }) {
  const { workspace } = await requireWorkspace();
  const { contract: c, room, propertyName, members, services } = await getContract((await params).id);
  const invoiceList = await contractInvoices(c.id);
  const canEdit = workspace.role !== "staff";
  const active = c.status === "active";
  // An ended contract lists everyone who lived there; an active one splits current and past.
  const current = active ? members.filter((m) => !m.leftOn) : members;
  const past = active ? members.filter((m) => m.leftOn) : [];
  const options = canEdit && active ? (await renterOptions()).filter((r) => !current.some((m) => m.renterId === r.id)) : [];

  return (
    <>
      <PageHeader
        title={
          <span className="flex items-center gap-3">
            {c.code} <ContractBadge status={c.status} />
          </span>
        }
        description={
          <>
            Phòng{" "}
            <Link href={`/app/properties/${room.propertyId}`} className="font-medium text-zinc-800 hover:underline">
              {room.code} · {propertyName}
            </Link>
          </>
        }
        back={{ href: "/app/contracts", label: "Hợp đồng" }}
        actions={
          canEdit && active ? (
            <ButtonLink href={`/app/contracts/${c.id}/edit`} variant="secondary">
              Sửa hợp đồng
            </ButtonLink>
          ) : null
        }
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Điều khoản" />
          <div className="p-5">
            <InfoList
              items={[
                { label: "Ngày bắt đầu", value: formatDate(c.startDate) },
                { label: "Ngày kết thúc", value: c.endDate ? formatDate(c.endDate) : "Không thời hạn" },
                ...(c.moveOutDate ? [{ label: "Ngày trả phòng", value: formatDate(c.moveOutDate) }] : []),
                { label: "Giá thuê", value: <span className="tabular-nums">{formatVnd(c.rentAmount)}/tháng</span> },
                { label: "Tiền cọc", value: <span className="tabular-nums">{formatVnd(c.depositAmount)}</span> },
                { label: "Số người ở", value: c.occupants },
              ]}
            />
            {c.notes ? <p className="mt-4 whitespace-pre-line rounded-lg bg-zinc-50 p-3 text-sm text-zinc-700">{c.notes}</p> : null}
          </div>
        </Card>

        <Card>
          <CardHeader title="Dịch vụ" />
          {services.length === 0 ? (
            <p className="p-5 text-sm text-zinc-500">Không áp dụng dịch vụ nào.</p>
          ) : (
            <ul className="divide-y divide-zinc-100">
              {services.map((s) => {
                const price = s.unitPriceOverride ?? s.unitPrice;
                return (
                  <li key={s.serviceId} className="flex justify-between gap-3 px-5 py-3 text-sm">
                    <span>
                      <span className="font-medium text-zinc-900">{s.name}</span>
                      {s.calcMethod === "per_unit" ? <span className="text-zinc-500"> × {s.quantity}</span> : null}
                      <span className="block text-zinc-500">{CALC_METHOD[s.calcMethod].label}</span>
                    </span>
                    <span className="text-right tabular-nums text-zinc-900">
                      {s.calcMethod === "metered_tiered" ? "Bậc thang" : `${formatVnd(price)}/${s.unitName}`}
                      {s.unitPriceOverride != null ? <span className="block text-xs text-amber-700">giá riêng</span> : null}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </div>

      <Card className="mt-6">
        <CardHeader
          title="Người thuê"
          description={active ? `${current.length} người đang ở theo hợp đồng` : `${members.length} người đã ở theo hợp đồng`}
        />
        <ul className="divide-y divide-zinc-100">
          {current.map((m) => (
            <li key={m.memberId} className="flex items-center justify-between gap-4 px-5 py-3">
              <div>
                <Link href={`/app/renters/${m.renterId}`} className="font-medium text-zinc-900 hover:underline">
                  {m.fullName}
                </Link>
                {m.isPrimary ? <span className="ml-2 text-xs font-medium text-emerald-700">Đứng tên</span> : null}
                {!active && m.leftOn ? <span className="ml-2 text-xs text-zinc-500">đến {formatDate(m.leftOn)}</span> : null}
                <p className="text-sm text-zinc-500">
                  {[m.phone, maskIdNumber(m.idNumberLast4) && `CCCD ${maskIdNumber(m.idNumberLast4)}`].filter(Boolean).join(" · ") ||
                    "Chưa có số điện thoại"}
                </p>
              </div>
              {canEdit && active && !m.isPrimary ? (
                <form action={removeMember.bind(null, c.id)}>
                  <input type="hidden" name="memberId" value={m.memberId} />
                  <button type="submit" className="text-sm text-zinc-500 hover:text-red-700 hover:underline">
                    Chuyển đi<span className="sr-only"> {m.fullName}</span>
                  </button>
                </form>
              ) : null}
            </li>
          ))}
        </ul>
        {past.length ? (
          <p className="border-t border-zinc-100 px-5 py-3 text-sm text-zinc-500">
            Đã chuyển đi: {past.map((m) => `${m.fullName} (${formatDate(m.leftOn)})`).join(", ")}
          </p>
        ) : null}
        {canEdit && active ? (
          <details className="border-t border-zinc-200 bg-zinc-50/50">
            <summary className="cursor-pointer list-none px-5 py-4 font-medium text-emerald-700 hover:underline">
              + Thêm người ở cùng
            </summary>
            <div className="px-5 pb-5">
              <AddMemberForm contractId={c.id} options={options} canStoreIdNumber={canStoreIdNumbers()} />
            </div>
          </details>
        ) : null}
      </Card>

      <Card className="mt-6">
        <CardHeader title="Hóa đơn" />
        {invoiceList.length === 0 ? (
          <p className="px-5 py-4 text-sm text-zinc-500">Chưa có hóa đơn nào.</p>
        ) : (
          <ul className="divide-y divide-zinc-100 text-sm">
            {invoiceList.map((i) => {
              const owed = i.status === "issued" || i.status === "partially_paid" ? i.total - i.paidAmount : 0;
              return (
                <li key={i.id} className="flex items-center justify-between gap-3 px-5 py-3">
                  <Link href={`/app/invoices/${i.id}`} className="font-medium text-emerald-700 hover:underline">
                    Kỳ {periodLabel(i.period)} <span className="font-normal text-zinc-500">· {i.code}</span>
                  </Link>
                  <span className="flex items-center gap-3">
                    <span className="tabular-nums text-zinc-900">
                      {formatVnd(i.total)}
                      {owed > 0 ? <span className="block text-right text-xs text-red-700">nợ {formatVnd(owed)}</span> : null}
                    </span>
                    <InvoiceBadge status={i.status} />
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      {c.status !== "draft" ? (
        <PortalCard
          contractId={c.id}
          token={c.portalToken}
          canEdit={canEdit}
          message={(link) =>
            portalMessage({ renterName: members.find((m) => m.isPrimary)?.fullName ?? null, roomCode: room.code, link })
          }
        />
      ) : null}

      {canEdit && active ? (
        <Card className="mt-6 border-red-200">
          <details>
            <summary className="cursor-pointer list-none px-5 py-4 font-medium text-red-700 hover:underline">
              Kết thúc hợp đồng…
            </summary>
            <div className="px-5 pb-5">
              <EndContractForm contractId={c.id} today={todayInVietnam()} />
            </div>
          </details>
        </Card>
      ) : null}
    </>
  );
}

/** The renter's own page for this contract: every invoice, what is owed, what was paid. */
function PortalCard({
  contractId,
  token,
  canEdit,
  message,
}: {
  contractId: string;
  token: string | null;
  canEdit: boolean;
  message: (link: string) => string;
}) {
  const link = token ? `${env.APP_URL}/r/${token}` : null;
  return (
    <Card className="mt-6">
      <CardHeader
        title="Trang cho người thuê"
        description="Một link cố định để người thuê tự xem mọi hóa đơn, số tiền còn nợ và lịch sử đã trả."
      />
      <div className="flex flex-col gap-3 p-5 text-sm">
        {link ? (
          <>
            <p className="whitespace-pre-line rounded-lg bg-zinc-50 p-3 text-zinc-700">{message(link)}</p>
            <div className="flex flex-wrap gap-2">
              <CopyButton text={message(link)}>Sao chép tin nhắn</CopyButton>
              <CopyButton text={link}>Sao chép link</CopyButton>
              <a
                href={link}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-9 items-center rounded-lg px-3 text-sm font-medium text-emerald-700 hover:bg-emerald-50"
              >
                Xem trang người thuê ↗
              </a>
            </div>
            <p className="text-zinc-500">Ai có link đều xem được, nên chỉ gửi cho người thuê. Trang không hiện số điện thoại, CCCD hay tiền cọc.</p>
            {canEdit ? (
              <div className="flex flex-wrap gap-2 border-t border-zinc-100 pt-3">
                <ActionButton
                  action={setPortalLink.bind(null, contractId, "rotate")}
                  pendingText="Đang đổi…"
                  confirm="Link cũ sẽ không mở được nữa. Gửi lại link mới cho người thuê."
                >
                  Đổi link
                </ActionButton>
                <ActionButton
                  action={disablePortalLink.bind(null, contractId)}
                  pendingText="Đang tắt…"
                  variant="danger"
                  confirm="Người thuê sẽ không mở được trang này nữa."
                >
                  Tắt link
                </ActionButton>
              </div>
            ) : null}
          </>
        ) : canEdit ? (
          <ActionButton action={setPortalLink.bind(null, contractId, "create")} pendingText="Đang tạo…" variant="primary">
            Tạo link cho người thuê
          </ActionButton>
        ) : (
          <p className="text-zinc-500">Chưa có link. Chủ trọ hoặc quản lý tạo được link.</p>
        )}
      </div>
    </Card>
  );
}
