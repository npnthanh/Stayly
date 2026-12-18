import { ArrowRight, Plus, Receipt } from "lucide-react";
import type { Metadata } from "next";
import { Suspense } from "react";
import { createProperty } from "@/app/actions/properties";
import { FormModalButton } from "@/components/modal";
import { ButtonLink, Card, PageHeader, PanelSkeleton } from "@/components/ui";
import { requireWorkspace } from "@/lib/auth/dal";
import { parsePeriodParam, periodLabel, periodOf, periodParam } from "@/lib/billing/period";
import { propertyOptions, readingSheet } from "@/lib/billing/queries";
import { todayInVietnam } from "@/lib/time";
import { PeriodPicker } from "../period-picker";
import { PropertyForm } from "../properties/property-form";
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
      <Card className="flex flex-col items-center gap-3 p-8 text-center text-[#5E587A]">
        <p className="text-sm">Chưa có nhà trọ nào để chốt số điện nước.</p>
        {workspace.role !== "staff" ? (
          <FormModalButton
            title="Thêm nhà trọ mới"
            description="Tạo nhà trọ trước khi thêm phòng và chốt chỉ số."
            trigger={
              <>
                <Plus className="size-4" strokeWidth={2} aria-hidden="true" />
                <span>Thêm nhà trọ</span>
              </>
            }
          >
            <PropertyForm action={createProperty} isNew />
          </FormModalButton>
        ) : null}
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
        <div className="mt-5 flex flex-col items-start justify-between gap-3 rounded-2xl border border-[#DDD6F3] bg-gradient-to-r from-[#EEF5FF] via-[#F6F3FC] to-[#FFF4EE] px-5 py-4 sm:flex-row sm:items-center">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-[#1E1B3A]">Chốt xong chỉ số điện nước?</p>
            <p className="text-xs text-[#5E587A]">
              Chuyển sang lập và phát hành hóa đơn tiền phòng kỳ {periodLabel(period)} cho tất cả các phòng.
            </p>
          </div>
          <ButtonLink href={`/app/invoices?period=${periodParam(period)}`} variant="peach" className="group shrink-0">
            <Receipt className="size-4" strokeWidth={1.85} aria-hidden="true" />
            <span>Tạo hóa đơn kỳ {periodLabel(period)}</span>
            <ArrowRight className="size-4 transition-transform duration-150 group-hover:translate-x-0.5" aria-hidden="true" />
          </ButtonLink>
        </div>
      ) : null}
    </>
  );
}
