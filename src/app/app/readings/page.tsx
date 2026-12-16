import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Card, PageHeader, PanelSkeleton } from "@/components/ui";
import { requireWorkspace } from "@/lib/auth/dal";
import { parsePeriodParam, periodLabel, periodOf, periodParam } from "@/lib/billing/period";
import { propertyOptions, readingSheet } from "@/lib/billing/queries";
import { todayInVietnam } from "@/lib/time";
import { PeriodPicker } from "../period-picker";
import { ReadingsForm } from "./readings-form";

export const metadata: Metadata = { title: "Chốt số điện nước · Stayly" };

export default function ReadingsPage({ searchParams }: PageProps<"/app/readings">) {
  return (
    <>
      <PageHeader
        title="Chốt số điện nước"
        description="Nhập chỉ số mới của từng phòng. Chỉ số cũ lấy từ kỳ trước."
      />
      <Suspense fallback={<PanelSkeleton rows={6} />}>
        <Readings searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Readings({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { workspace } = await requireWorkspace();
  const sp = await searchParams;
  const period = parsePeriodParam(sp.period) ?? periodOf(todayInVietnam());
  const props = await propertyOptions();

  if (!props.length) {
    return (
      <Card className="p-8 text-center text-zinc-600">
        Chưa có nhà trọ nào.{" "}
        <Link href="/app/properties/new" className="font-medium text-emerald-700 hover:underline">
          Thêm nhà trọ
        </Link>
      </Card>
    );
  }
  const property = props.find((p) => p.id === sp.property) ?? props[0];
  const sheet = await readingSheet(property.id, period);

  return (
    <>
      <PeriodPicker basePath="/app/readings" period={period} properties={props} propertyId={property.id} />
      {sheet.length === 0 ? (
        <Card className="p-8 text-center text-zinc-600">
          Kỳ {periodLabel(period)}, {property.name} không có phòng nào đang thuê dùng dịch vụ tính theo chỉ số.
        </Card>
      ) : (
        <Card>
          <ReadingsForm propertyId={property.id} period={period} rows={sheet} />
        </Card>
      )}
      {workspace.role !== "staff" ? (
        <p className="mt-4 text-sm text-zinc-600">
          Chốt xong thì{" "}
          <Link href={`/app/invoices?period=${periodParam(period)}`} className="font-medium text-emerald-700 hover:underline">
            tạo hóa đơn kỳ {periodLabel(period)} →
          </Link>
        </p>
      ) : null}
    </>
  );
}
