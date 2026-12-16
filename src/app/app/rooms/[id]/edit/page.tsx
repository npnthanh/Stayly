import type { Metadata } from "next";
import { Suspense } from "react";
import { Card, PageHeader, PanelSkeleton } from "@/components/ui";
import { requireRole } from "@/lib/auth/dal";
import { getRoom, roomHasContracts } from "@/lib/properties/queries";
import { DeleteRoomForm, EditRoomForm } from "./room-edit-forms";

export const metadata: Metadata = { title: "Sửa phòng · Stayly" };

export default function EditRoomPage({ params }: PageProps<"/app/rooms/[id]/edit">) {
  return (
    <Suspense fallback={<PanelSkeleton rows={4} />}>
      <EditRoom params={params} />
    </Suspense>
  );
}

async function EditRoom({ params }: { params: Promise<{ id: string }> }) {
  await requireRole("owner", "manager");
  const { room, propertyName } = await getRoom((await params).id);
  const hasContracts = await roomHasContracts(room.id);

  return (
    <>
      <PageHeader title={`Sửa phòng ${room.code}`} back={{ href: `/app/properties/${room.propertyId}`, label: propertyName }} />
      <Card className="max-w-2xl p-6">
        <EditRoomForm room={room} />
      </Card>
      <Card className="mt-6 max-w-2xl border-red-200 p-6">
        <h2 className="font-semibold text-zinc-900">Xóa phòng</h2>
        {hasContracts ? (
          <p className="mt-1 text-sm text-zinc-600">
            Phòng này đã có hợp đồng nên không xóa được, để giữ lịch sử thu tiền. Nếu không cho thuê nữa, chuyển trạng thái
            sang “Đang sửa”.
          </p>
        ) : (
          <DeleteRoomForm roomId={room.id} code={room.code} />
        )}
      </Card>
    </>
  );
}
