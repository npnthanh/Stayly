import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ButtonLink, Card, PageHeader, PanelSkeleton } from "@/components/ui";
import { requireWorkspace } from "@/lib/auth/dal";
import { listProperties } from "@/lib/properties/queries";

export const metadata: Metadata = { title: "Nhà & phòng · Stayly" };

export default function PropertiesPage() {
  return (
    <>
      <PageHeader title="Nhà & phòng" actions={<ButtonLink href="/app/properties/new">Thêm nhà</ButtonLink>} />
      <Suspense fallback={<PanelSkeleton />}>
        <PropertyList />
      </Suspense>
    </>
  );
}

async function PropertyList() {
  await requireWorkspace();
  const list = await listProperties();

  if (list.length === 0) {
    return (
      <Card className="p-8 text-center">
        <p className="font-medium text-zinc-900">Chưa có nhà trọ nào</p>
        <p className="mt-1 text-zinc-600">Thêm nhà trước, rồi thêm phòng và bảng giá điện nước cho nhà đó.</p>
        <div className="mt-4">
          <ButtonLink href="/app/properties/new">Thêm nhà đầu tiên</ButtonLink>
        </div>
      </Card>
    );
  }

  return (
    <ul className="grid gap-4 sm:grid-cols-2">
      {list.map((p) => (
        <li key={p.id}>
          <Link
            href={`/app/properties/${p.id}`}
            className="block rounded-xl border border-zinc-200 bg-white p-5 transition hover:border-emerald-600"
          >
            <p className="font-semibold text-zinc-900">{p.name}</p>
            {p.address ? <p className="mt-0.5 truncate text-sm text-zinc-500">{p.address}</p> : null}
            <dl className="mt-4 flex gap-6 text-sm">
              <div>
                <dt className="text-zinc-500">Phòng</dt>
                <dd className="font-semibold tabular-nums text-zinc-900">{p.rooms}</dd>
              </div>
              <div>
                <dt className="text-zinc-500">Đang thuê</dt>
                <dd className="font-semibold tabular-nums text-zinc-900">{p.occupied}</dd>
              </div>
              <div>
                <dt className="text-zinc-500">Trống</dt>
                <dd className="font-semibold tabular-nums text-emerald-700">{p.vacant}</dd>
              </div>
            </dl>
          </Link>
        </li>
      ))}
    </ul>
  );
}
