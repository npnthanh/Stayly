import type { Metadata } from "next";
import { Suspense } from "react";
import { updateProperty } from "@/app/actions/properties";
import { Card, PageHeader, PanelSkeleton } from "@/components/ui";
import { requireRole } from "@/lib/auth/dal";
import { getProperty } from "@/lib/properties/queries";
import { PropertyForm } from "../../property-form";

export const metadata: Metadata = { title: "Sửa nhà · Stayly" };

export default function EditPropertyPage({ params }: PageProps<"/app/properties/[id]/edit">) {
  return (
    <Suspense fallback={<PanelSkeleton rows={4} />}>
      <EditProperty params={params} />
    </Suspense>
  );
}

async function EditProperty({ params }: { params: Promise<{ id: string }> }) {
  await requireRole("owner", "manager");
  const property = await getProperty((await params).id);
  return (
    <>
      <PageHeader title="Sửa thông tin nhà" back={{ href: `/app/properties/${property.id}`, label: property.name }} />
      <Card className="p-6">
        <PropertyForm action={updateProperty.bind(null, property.id)} defaults={property} />
      </Card>
    </>
  );
}
