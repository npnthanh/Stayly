import { count, eq } from "drizzle-orm";
import type { Metadata } from "next";
import { Suspense } from "react";
import { contracts, invoices, properties, rooms } from "@/db/schema";
import Link from "next/link";
import { requireWorkspace, tenantQuery } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Tổng quan · Stayly" };

export default function DashboardPage() {
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">Tổng quan</h1>
      <Suspense fallback={<StatsSkeleton />}>
        <Stats />
      </Suspense>
    </>
  );
}

async function Stats() {
  const { workspace } = await requireWorkspace();

  // RLS limits every count to the current workspace, with no tenant filter in the query.
  const stats = await tenantQuery(async (tx) => {
    const [[p], [r], [occupied], [c], [unpaid]] = await Promise.all([
      tx.select({ n: count() }).from(properties),
      tx.select({ n: count() }).from(rooms),
      tx.select({ n: count() }).from(rooms).where(eq(rooms.status, "occupied")),
      tx.select({ n: count() }).from(contracts).where(eq(contracts.status, "active")),
      tx.select({ n: count() }).from(invoices).where(eq(invoices.status, "issued")),
    ]);
    return { properties: p.n, rooms: r.n, occupied: occupied.n, contracts: c.n, unpaid: unpaid.n };
  });

  const cards = [
    { label: "Nhà trọ", value: stats.properties },
    { label: "Phòng đang thuê", value: `${stats.occupied}/${stats.rooms}` },
    { label: "Hợp đồng hiệu lực", value: stats.contracts },
    { label: "Hóa đơn chưa thu", value: stats.unpaid },
  ];

  return (
    <>
      <p className="mt-1 text-zinc-600">{workspace.name}</p>
      <dl className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {cards.map((c) => (
          <div key={c.label} className="rounded-xl border border-zinc-200 bg-white p-4">
            <dt className="text-sm text-zinc-500">{c.label}</dt>
            <dd className="mt-1 text-2xl font-semibold tabular-nums text-zinc-900">{c.value}</dd>
          </div>
        ))}
      </dl>
      {stats.properties === 0 ? (
        <p className="mt-8 rounded-xl border border-dashed border-zinc-300 bg-white p-6 text-zinc-600">
          Chưa có dữ liệu.{" "}
          <Link href="/app/properties/new" className="font-medium text-emerald-700 hover:underline">
            Thêm nhà trọ đầu tiên
          </Link>{" "}
          để bắt đầu.
        </p>
      ) : null}
    </>
  );
}

function StatsSkeleton() {
  return (
    <div className="mt-12 grid grid-cols-2 gap-4 lg:grid-cols-4" aria-hidden="true">
      {Array.from({ length: 4 }, (_, i) => (
        <div key={i} className="h-[86px] animate-pulse rounded-xl bg-zinc-100" />
      ))}
    </div>
  );
}
