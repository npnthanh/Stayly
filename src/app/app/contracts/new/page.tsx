import type { Metadata } from "next";
import { Suspense } from "react";
import { createContract } from "@/app/actions/contracts";
import { Card, PageHeader, PanelSkeleton } from "@/components/ui";
import { requireRole } from "@/lib/auth/dal";
import { activeServices, availableRooms, renterOptions } from "@/lib/contracts/queries";
import { canStoreIdNumbers } from "@/lib/renters/pii";
import { todayInVietnam } from "@/lib/time";
import { ContractForm } from "../contract-form";

export const metadata: Metadata = { title: "Tạo hợp đồng · Stayly" };

export default function NewContractPage({ searchParams }: PageProps<"/app/contracts/new">) {
  return (
    <>
      <PageHeader title="Tạo hợp đồng" back={{ href: "/app/contracts", label: "Hợp đồng" }} />
      <Suspense fallback={<PanelSkeleton rows={6} />}>
        <NewContract searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function NewContract({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireRole("owner", "manager");
  const roomId = (await searchParams).roomId;
  const [rooms, services, renters] = await Promise.all([availableRooms(), activeServices(), renterOptions()]);

  return (
    <Card className="p-6">
      <ContractForm
        mode="create"
        action={createContract}
        rooms={rooms}
        services={services}
        renterOptions={renters}
        initialRoomId={typeof roomId === "string" && rooms.some((r) => r.id === roomId) ? roomId : undefined}
        canStoreIdNumber={canStoreIdNumbers()}
        today={todayInVietnam()}
      />
    </Card>
  );
}
