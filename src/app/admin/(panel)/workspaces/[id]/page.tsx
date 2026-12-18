import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { Card, CardHeader, InfoList, PageHeader, PanelSkeleton, TenantBadge } from "@/components/ui";
import { describeAdminAction } from "@/lib/admin/labels";
import { getTenant, planOptions } from "@/lib/admin/queries";
import { formatDateTime, formatDay } from "@/lib/time";
import { PlanForm, StatusForm, TrialForm } from "./admin-forms";

export const metadata: Metadata = { title: "Chủ trọ · Quản trị Stayly" };

const ROLE_LABEL = { owner: "Chủ", manager: "Quản lý", staff: "Nhân viên" } as const;

export default function AdminWorkspacePage({ params }: PageProps<"/admin/workspaces/[id]">) {
  return (
    <Suspense fallback={<PanelSkeleton rows={6} />}>
      <WorkspaceDetail params={params} />
    </Suspense>
  );
}

async function WorkspaceDetail({ params }: { params: Promise<{ id: string }> }) {
  const id = z.uuid().safeParse((await params).id);
  if (!id.success) notFound();
  const [data, plans] = await Promise.all([getTenant(id.data), planOptions()]);
  if (!data) notFound();
  const { tenant: t, members, history } = data;
  const now = new Date();
  const overLimit = t.maxRooms !== null && t.rooms > t.maxRooms;
  const trialEnded = t.status === "trialing" && t.trialEndsAt !== null && t.trialEndsAt < now;

  return (
    <>
      <PageHeader
        title={t.name}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <TenantBadge status={t.status} />
            <span className="text-zinc-500">{t.slug}</span>
          </span>
        }
        back={{ href: "/admin/workspaces", label: "Chủ trọ" }}
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="flex flex-col gap-6 lg:col-span-2">
          <Card>
            <CardHeader title="Thông tin" />
            <div className="p-5">
              <InfoList
                items={[
                  { label: "Gói", value: t.planName ?? "Chưa có" },
                  {
                    label: "Phòng",
                    value: (
                      <span className={overLimit ? "font-medium text-red-700" : undefined}>
                        {t.rooms}
                        {t.maxRooms !== null ? ` / ${t.maxRooms}` : " (không giới hạn)"}
                        {overLimit ? " · vượt giới hạn gói" : ""}
                      </span>
                    ),
                  },
                  { label: "Nhà trọ", value: t.properties },
                  { label: "Hợp đồng hiệu lực", value: t.activeContracts },
                  { label: "Hóa đơn đã phát hành", value: t.invoices },
                  { label: "Phát hành gần nhất", value: formatDay(t.lastInvoiceAt) },
                  {
                    label: "Dùng thử tới",
                    value: (
                      <span className={trialEnded ? "font-medium text-red-700" : undefined}>
                        {formatDay(t.trialEndsAt)}
                        {trialEnded ? " · đã hết" : ""}
                      </span>
                    ),
                  },
                  { label: "Đã trả tới", value: t.paidUntil ? formatDay(t.paidUntil) : "Chưa trả" },
                  ...(t.status === "suspended"
                    ? [{ label: "Lý do khóa", value: t.suspendReason === "billing" ? "Quá hạn thanh toán (trả tiền là tự mở)" : "Do quản trị viên" }]
                    : []),
                  { label: "Ngày tạo", value: formatDay(t.createdAt) },
                ]}
              />
            </div>
          </Card>

          <Card>
            <CardHeader title="Thành viên" description="Tài khoản đăng nhập vào workspace này." />
            <ul className="divide-y divide-zinc-100">
              {members.map((m) => (
                <li key={m.userId} className="flex flex-col gap-1 px-5 py-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="font-medium text-zinc-900">
                      {m.fullName} <span className="font-normal text-zinc-500">· {ROLE_LABEL[m.role]}</span>
                    </p>
                    <p className="truncate text-sm text-zinc-600">
                      {m.email}
                      {m.phone ? ` · ${m.phone}` : ""}
                    </p>
                  </div>
                  <p className="shrink-0 text-sm text-zinc-500">Đăng nhập gần nhất: {formatDateTime(m.lastLogin)}</p>
                </li>
              ))}
              {members.length === 0 ? <li className="px-5 py-4 text-sm text-zinc-500">Không có thành viên.</li> : null}
            </ul>
          </Card>

          <Card>
            <CardHeader title="Lịch sử quản trị" description="Thao tác của quản trị viên Stayly trên workspace này." />
            {history.length ? (
              <ul className="divide-y divide-zinc-100">
                {history.map((h) => (
                  <li key={h.id} className="px-5 py-3 text-sm">
                    <p className="text-zinc-900">{describeAdminAction(h.action, h.data)}</p>
                    <p className="text-zinc-500">
                      {formatDateTime(h.createdAt)} · {h.actorName ?? "Dòng lệnh"}
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="px-5 py-4 text-sm text-zinc-500">Chưa có thao tác nào.</p>
            )}
          </Card>
        </div>

        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader title="Gói dịch vụ" />
            <div className="p-5">
              <PlanForm tenantId={t.id} current={t.planId} plans={plans} />
            </div>
          </Card>
          <Card>
            <CardHeader title="Trạng thái" />
            <div className="p-5">
              <StatusForm tenantId={t.id} current={t.status} />
            </div>
          </Card>
          {!t.paidUntil &&
          (t.status === "trialing" || t.status === "past_due" || (t.status === "suspended" && t.suspendReason === "billing")) ? (
            <Card>
              <CardHeader title="Dùng thử" description={t.status === "trialing" ? undefined : "Mở lại dùng thử cho workspace chưa trả tiền lần nào."} />
              <div className="p-5">
                <TrialForm tenantId={t.id} />
              </div>
            </Card>
          ) : null}
        </div>
      </div>
    </>
  );
}
