import type { Metadata } from "next";
import { Suspense } from "react";
import { updateService } from "@/app/actions/properties";
import { Card, PageHeader, PanelSkeleton } from "@/components/ui";
import { requireRole } from "@/lib/auth/dal";
import { getService } from "@/lib/properties/queries";
import { ServiceForm } from "../../../properties/service-form";

export const metadata: Metadata = { title: "Sửa dịch vụ · Stayly" };

export default function EditServicePage({ params }: PageProps<"/app/services/[id]/edit">) {
  return (
    <Suspense fallback={<PanelSkeleton rows={4} />}>
      <EditService params={params} />
    </Suspense>
  );
}

async function EditService({ params }: { params: Promise<{ id: string }> }) {
  await requireRole("owner", "manager");
  const { service, propertyName } = await getService((await params).id);
  return (
    <>
      <PageHeader
        title={`Sửa dịch vụ ${service.name}`}
        back={{ href: `/app/properties/${service.propertyId}#services`, label: propertyName }}
      />
      <Card className="max-w-2xl p-6">
        <ServiceForm action={updateService.bind(null, service.id)} defaults={service} />
      </Card>
    </>
  );
}
