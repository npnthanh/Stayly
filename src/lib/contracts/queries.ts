import "server-only";
import { and, asc, desc, eq, ilike, inArray, isNull, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { notFound } from "next/navigation";
import { contractMembers, contractServices, contracts, properties, renters, rooms, services } from "@/db/schema";
import { tenantQuery } from "@/lib/auth/dal";
import { parseId } from "@/lib/properties/queries";

/* All reads go through tenantQuery: RLS scopes them to the current workspace. */

export type ContractStatusFilter = "active" | "ended" | "all";

const primaryMember = alias(contractMembers, "primary_member");
const primaryRenter = alias(renters, "primary_renter");

export function listContracts(filter: ContractStatusFilter) {
  const where =
    filter === "active"
      ? eq(contracts.status, "active")
      : filter === "ended"
        ? inArray(contracts.status, ["ended", "terminated"])
        : undefined;

  return tenantQuery((tx) =>
    tx
      .select({
        id: contracts.id,
        code: contracts.code,
        status: contracts.status,
        startDate: contracts.startDate,
        endDate: contracts.endDate,
        moveOutDate: contracts.moveOutDate,
        rentAmount: contracts.rentAmount,
        roomCode: rooms.code,
        propertyName: properties.name,
        renterName: primaryRenter.fullName,
        renterPhone: primaryRenter.phone,
      })
      .from(contracts)
      .innerJoin(rooms, eq(rooms.id, contracts.roomId))
      .innerJoin(properties, eq(properties.id, rooms.propertyId))
      .leftJoin(primaryMember, and(eq(primaryMember.contractId, contracts.id), eq(primaryMember.isPrimary, true)))
      .leftJoin(primaryRenter, eq(primaryRenter.id, primaryMember.renterId))
      .where(where)
      .orderBy(desc(contracts.startDate), desc(contracts.createdAt)),
  );
}

export async function getContract(id: string) {
  const contractId = parseId(id);
  return tenantQuery(async (tx) => {
    const [row] = await tx
      .select({ contract: contracts, room: rooms, propertyName: properties.name })
      .from(contracts)
      .innerJoin(rooms, eq(rooms.id, contracts.roomId))
      .innerJoin(properties, eq(properties.id, rooms.propertyId))
      .where(eq(contracts.id, contractId))
      .limit(1);
    if (!row) notFound();

    const [members, contractSvcs] = await Promise.all([
      tx
        .select({
          memberId: contractMembers.id,
          isPrimary: contractMembers.isPrimary,
          joinedOn: contractMembers.joinedOn,
          leftOn: contractMembers.leftOn,
          renterId: renters.id,
          fullName: renters.fullName,
          phone: renters.phone,
          idNumberLast4: renters.idNumberLast4,
        })
        .from(contractMembers)
        .innerJoin(renters, eq(renters.id, contractMembers.renterId))
        .where(eq(contractMembers.contractId, contractId))
        .orderBy(desc(contractMembers.isPrimary), asc(renters.fullName)),
      tx
        .select({
          serviceId: services.id,
          name: services.name,
          calcMethod: services.calcMethod,
          unitName: services.unitName,
          unitPrice: services.unitPrice,
          unitPriceOverride: contractServices.unitPriceOverride,
          quantity: contractServices.quantity,
        })
        .from(contractServices)
        .innerJoin(services, eq(services.id, contractServices.serviceId))
        .where(eq(contractServices.contractId, contractId))
        .orderBy(asc(services.sortOrder), asc(services.name)),
    ]);
    return { ...row, members, services: contractSvcs };
  });
}

/** Rooms a new contract can use, with the data the form needs to prefill. */
export function availableRooms() {
  return tenantQuery((tx) =>
    tx
      .select({
        id: rooms.id,
        code: rooms.code,
        status: rooms.status,
        baseRent: rooms.baseRent,
        maxOccupants: rooms.maxOccupants,
        propertyId: properties.id,
        propertyName: properties.name,
      })
      .from(rooms)
      .innerJoin(properties, eq(properties.id, rooms.propertyId))
      .where(and(inArray(rooms.status, ["vacant", "reserved"]), isNull(properties.archivedAt)))
      .orderBy(asc(properties.name), asc(rooms.floor), sql`length(${rooms.code})`, asc(rooms.code)),
  );
}

/** Active services of every property, for the contract form's service checklist. */
export function activeServices() {
  return tenantQuery((tx) =>
    tx
      .select({
        id: services.id,
        propertyId: services.propertyId,
        name: services.name,
        calcMethod: services.calcMethod,
        unitName: services.unitName,
        unitPrice: services.unitPrice,
        isDefault: services.isDefault,
      })
      .from(services)
      .where(eq(services.isActive, true))
      .orderBy(asc(services.sortOrder), asc(services.name)),
  );
}

/** Active services of one property (edit form). */
export function propertyServices(propertyId: string) {
  return activeServices().then((list) => list.filter((s) => s.propertyId === propertyId));
}

/* ------------------------------- renters ------------------------------- */

const activeMember = alias(contractMembers, "active_member");
const activeContract = alias(contracts, "active_contract");
const activeRoom = alias(rooms, "active_room");

export function listRenters(query: string) {
  const q = query.trim();
  const digits = q.replace(/\D/g, "");
  const search = q
    ? or(
        ilike(renters.fullName, `%${q}%`),
        digits.length >= 3 ? ilike(renters.phone, `%${digits}%`) : undefined,
        digits.length === 4 ? eq(renters.idNumberLast4, digits) : undefined,
      )
    : undefined;

  return tenantQuery((tx) =>
    tx
      .select({
        id: renters.id,
        fullName: renters.fullName,
        phone: renters.phone,
        idNumberLast4: renters.idNumberLast4,
        contractId: activeContract.id,
        roomCode: activeRoom.code,
      })
      .from(renters)
      .leftJoin(activeMember, and(eq(activeMember.renterId, renters.id), isNull(activeMember.leftOn)))
      .leftJoin(activeContract, and(eq(activeContract.id, activeMember.contractId), eq(activeContract.status, "active")))
      .leftJoin(activeRoom, eq(activeRoom.id, activeContract.roomId))
      .where(search)
      .orderBy(asc(renters.fullName))
      .limit(200),
  ).then(dedupeRenters);
}

/** A renter in two active contracts appears twice in the join; keep the first row. */
function dedupeRenters<T extends { id: string; contractId: string | null }>(rows: T[]): T[] {
  const seen = new Map<string, T>();
  for (const r of rows) {
    const prev = seen.get(r.id);
    if (!prev || (!prev.contractId && r.contractId)) seen.set(r.id, r);
  }
  return [...seen.values()];
}

/** Renters for the "existing renter" picker. */
export function renterOptions() {
  return tenantQuery((tx) =>
    tx
      .select({ id: renters.id, fullName: renters.fullName, phone: renters.phone })
      .from(renters)
      .orderBy(asc(renters.fullName))
      .limit(500),
  );
}

export async function getRenter(id: string) {
  const renterId = parseId(id);
  return tenantQuery(async (tx) => {
    const [renter] = await tx.select().from(renters).where(eq(renters.id, renterId)).limit(1);
    if (!renter) notFound();
    const history = await tx
      .select({
        contractId: contracts.id,
        code: contracts.code,
        status: contracts.status,
        startDate: contracts.startDate,
        moveOutDate: contracts.moveOutDate,
        roomCode: rooms.code,
        propertyName: properties.name,
        isPrimary: contractMembers.isPrimary,
      })
      .from(contractMembers)
      .innerJoin(contracts, eq(contracts.id, contractMembers.contractId))
      .innerJoin(rooms, eq(rooms.id, contracts.roomId))
      .innerJoin(properties, eq(properties.id, rooms.propertyId))
      .where(eq(contractMembers.renterId, renterId))
      .orderBy(desc(contracts.startDate));
    return { renter, history };
  });
}
