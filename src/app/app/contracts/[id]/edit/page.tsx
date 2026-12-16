import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { updateContract } from "@/app/actions/contracts";
import { Card, PageHeader, PanelSkeleton } from "@/components/ui";
import { requireRole } from "@/lib/auth/dal";
import { getContract, propertyServices } from "@/lib/contracts/queries";
import { todayInVietnam } from "@/lib/time";
import { ContractForm } from "../../contract-form";

export const metadata: Metadata = { title: "Sửa hợp đồng · Stayly" };

export default function EditContractPage({ params }: PageProps<"/app/contracts/[id]/edit">) {
  return (
    <Suspense fallback={<PanelSkeleton rows={6} />}>
      <EditContract params={params} />
    </Suspense>
  );
}

async function EditContract({ params }: { params: Promise<{ id: string }> }) {
  await requireRole("owner", "manager");
  const { contract, room, services: picked } = await getContract((await params).id);
  if (contract.status !== "active") redirect(`/app/contracts/${contract.id}`);
  const services = await propertyServices(room.propertyId);

  return (
    <>
      <PageHeader title={`Sửa hợp đồng ${contract.code}`} back={{ href: `/app/contracts/${contract.id}`, label: contract.code }} />
      <Card className="p-6">
        <ContractForm
          mode="edit"
          action={updateContract.bind(null, contract.id)}
          propertyId={room.propertyId}
          services={services}
          defaults={contract}
          picked={picked}
          today={todayInVietnam()}
        />
      </Card>
    </>
  );
}
