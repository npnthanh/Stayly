import "server-only";
import { and, asc, count, eq, isNull, sql } from "drizzle-orm";
import { notFound } from "next/navigation";
import { z } from "zod";
import { contracts, properties, rooms, services } from "@/db/schema";
import { tenantQuery } from "@/lib/auth/dal";

/**
 * Reads for properties, rooms and services. All go through tenantQuery, so RLS
 * already limits them to the current workspace: no tenant filter needed here.
 */

export type PropertySummary = Awaited<ReturnType<typeof listProperties>>[number];

export function listProperties() {
  return tenantQuery((tx) =>
    tx
      .select({
        id: properties.id,
        name: properties.name,
        address: properties.address,
        rooms: count(rooms.id),
        occupied: sql<number>`(count(*) filter (where ${rooms.status} = 'occupied'))::int`,
        vacant: sql<number>`(count(*) filter (where ${rooms.status} = 'vacant'))::int`,
      })
      .from(properties)
      .leftJoin(rooms, eq(rooms.propertyId, properties.id))
      .where(isNull(properties.archivedAt))
      .groupBy(properties.id)
      .orderBy(asc(properties.name)),
  );
}

/** A route param must be a UUID before it reaches Postgres, otherwise the query errors. */
export function parseId(id: string): string {
  const parsed = z.uuid().safeParse(id);
  if (!parsed.success) notFound();
  return parsed.data;
}

export async function getProperty(id: string) {
  const propertyId = parseId(id);
  const [property] = await tenantQuery((tx) =>
    tx.select().from(properties).where(eq(properties.id, propertyId)).limit(1),
  );
  if (!property) notFound();
  return property;
}

export function listRooms(propertyId: string) {
  return tenantQuery((tx) =>
    tx
      .select({
        id: rooms.id,
        code: rooms.code,
        floor: rooms.floor,
        areaM2: rooms.areaM2,
        baseRent: rooms.baseRent,
        maxOccupants: rooms.maxOccupants,
        status: rooms.status,
        notes: rooms.notes,
        contractId: contracts.id,
        hasContracts: sql<boolean>`exists (select 1 from ${contracts} c where c.room_id = ${rooms.id})`,
      })
      .from(rooms)
      // At most one active contract per room (unique index), so this never duplicates rows.
      .leftJoin(contracts, and(eq(contracts.roomId, rooms.id), eq(contracts.status, "active")))
      .where(eq(rooms.propertyId, propertyId))
      // Natural order: P2 before P10.
      .orderBy(asc(rooms.floor), sql`length(${rooms.code})`, asc(rooms.code)),
  );
}

export function listServices(propertyId: string) {
  return tenantQuery((tx) =>
    tx
      .select()
      .from(services)
      .where(eq(services.propertyId, propertyId))
      .orderBy(asc(services.sortOrder), asc(services.name)),
  );
}

export async function getRoom(id: string) {
  const roomId = parseId(id);
  const [row] = await tenantQuery((tx) =>
    tx
      .select({ room: rooms, propertyName: properties.name })
      .from(rooms)
      .innerJoin(properties, eq(properties.id, rooms.propertyId))
      .where(eq(rooms.id, roomId))
      .limit(1),
  );
  if (!row) notFound();
  return row;
}

export async function getService(id: string) {
  const serviceId = parseId(id);
  const [row] = await tenantQuery((tx) =>
    tx
      .select({ service: services, propertyName: properties.name })
      .from(services)
      .innerJoin(properties, eq(properties.id, services.propertyId))
      .where(eq(services.id, serviceId))
      .limit(1),
  );
  if (!row) notFound();
  return row;
}

/** Whether a room has ever had a contract (then it cannot be deleted, only marked). */
export async function roomHasContracts(roomId: string): Promise<boolean> {
  const [row] = await tenantQuery((tx) =>
    tx.select({ n: count() }).from(contracts).where(eq(contracts.roomId, roomId)),
  );
  return row.n > 0;
}
