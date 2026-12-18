import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Card, PageHeader, PanelSkeleton } from "@/components/ui";
import { describeAdminAction } from "@/lib/admin/labels";
import { adminLog } from "@/lib/admin/queries";
import { formatDateTime } from "@/lib/time";

export const metadata: Metadata = { title: "Nhật ký · Quản trị Stayly" };

export default function AdminLogPage() {
  return (
    <>
      <PageHeader title="Nhật ký quản trị" description="100 thao tác gần nhất của quản trị viên Stayly." />
      <Suspense fallback={<PanelSkeleton rows={6} />}>
        <LogList />
      </Suspense>
    </>
  );
}

async function LogList() {
  const entries = await adminLog({ limit: 100 });
  if (entries.length === 0) {
    return (
      <p className="rounded-2xl border border-dashed border-[#D3C8EE] bg-white p-8 text-center text-sm text-[#6C668A]">
        Chưa có thao tác nào.
      </p>
    );
  }
  return (
    <Card>
      <ul className="divide-y divide-[#F0ECFA]">
        {entries.map((e) => (
          <li key={e.id} className="flex flex-col gap-1 px-5 py-3.5 text-sm sm:flex-row sm:items-center sm:justify-between sm:gap-6">
            <div className="min-w-0">
              <p className="font-medium text-[#1E1B3A]">{describeAdminAction(e.action, e.data)}</p>
              {e.tenantId ? (
                <Link href={`/admin/workspaces/${e.tenantId}`} className="text-xs font-medium text-[#3B74E8] hover:underline">
                  {e.tenantName ?? "Workspace"}
                </Link>
              ) : null}
            </div>
            <p className="shrink-0 text-xs text-[#6C668A]">
              {formatDateTime(e.createdAt)} · {e.actorName ?? "Dòng lệnh"}
            </p>
          </li>
        ))}
      </ul>
    </Card>
  );
}
