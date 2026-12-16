import type { Metadata } from "next";
import { createProperty } from "@/app/actions/properties";
import { Card, PageHeader } from "@/components/ui";
import { PropertyForm } from "../property-form";

export const metadata: Metadata = { title: "Thêm nhà · Stayly" };

export default function NewPropertyPage() {
  return (
    <>
      <PageHeader title="Thêm nhà" back={{ href: "/app/properties", label: "Nhà & phòng" }} />
      <Card className="p-6">
        <PropertyForm action={createProperty} isNew />
      </Card>
    </>
  );
}
