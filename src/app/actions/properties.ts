"use server";

import { eq } from "drizzle-orm";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { properties, rooms, services } from "@/db/schema";
import { requireRole, tenantQuery } from "@/lib/auth/dal";
import { isForeignKeyViolation, isUniqueViolation } from "@/lib/db-errors";
import { formValues, zodFieldErrors } from "@/lib/forms";
import { parseTiers, parseVnd } from "@/lib/money";
import { CALC_METHOD, DEFAULT_SERVICES, SERVICE_KIND } from "@/lib/properties/labels";
import type { FormState } from "./form-state";

/*
 * Every action re-checks the session and role itself (never trust the page that
 * rendered the form) and writes through tenantQuery, so RLS confines it to the
 * current workspace even if the client tampers with ids.
 */

const EDITORS = ["owner", "manager"] as const;

/* ----------------------------- field types ----------------------------- */

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Tối đa ${max} ký tự.`)
    .transform((v) => v || null);

/** Empty → null; accepts "20,5" as 20.5. */
const optionalNumber = (opts: { min: number; max: number; int?: boolean; label: string }) =>
  z.string().transform((raw, ctx) => {
    const v = raw.trim().replace(",", ".");
    if (!v) return null;
    const n = Number(v);
    if (!Number.isFinite(n) || n < opts.min || n > opts.max || (opts.int && !Number.isInteger(n))) {
      ctx.addIssue({ code: "custom", message: `${opts.label} phải là ${opts.int ? "số nguyên " : ""}từ ${opts.min} đến ${opts.max}.` });
      return z.NEVER;
    }
    return n;
  });

const requiredInt = (opts: { min: number; max: number; label: string }) =>
  optionalNumber({ ...opts, int: true }).transform((n, ctx) => {
    if (n === null) {
      ctx.addIssue({ code: "custom", message: `Nhập ${opts.label.toLowerCase()}.` });
      return z.NEVER;
    }
    return n;
  });

const money = (label: string) =>
  z.string().transform((raw, ctx) => {
    const n = parseVnd(raw);
    if (n === null) {
      ctx.addIssue({ code: "custom", message: `${label} không hợp lệ. Ví dụ: 3.500.000 hoặc 3tr5.` });
      return z.NEVER;
    }
    return n;
  });

const checkbox = z.string().transform((v) => v === "on");

/** FormData → plain object of strings; missing fields (unchecked boxes, hidden inputs) become "". */
function read(formData: FormData, fields: string[]) {
  const out: Record<string, string> = {};
  for (const f of fields) {
    const v = formData.get(f);
    out[f] = typeof v === "string" ? v : "";
  }
  return out;
}

function invalid(error: z.ZodError, formData: FormData): FormState {
  return { fieldErrors: zodFieldErrors(error), values: formValues(formData) };
}

/* ------------------------------ properties ----------------------------- */

const propertySchema = z.object({
  name: z.string().trim().min(1, "Nhập tên nhà.").max(100, "Tối đa 100 ký tự."),
  address: optionalText(300),
  billingDay: requiredInt({ min: 1, max: 28, label: "Ngày chốt số" }),
  paymentDueDays: requiredInt({ min: 0, max: 31, label: "Số ngày được trả chậm" }),
  notes: optionalText(1000),
});
const PROPERTY_FIELDS = ["name", "address", "billingDay", "paymentDueDays", "notes"];

export async function createProperty(_prev: FormState, formData: FormData): Promise<FormState> {
  const { workspace } = await requireRole(...EDITORS);
  const parsed = propertySchema.safeParse(read(formData, PROPERTY_FIELDS));
  if (!parsed.success) return invalid(parsed.error, formData);
  const withDefaults = formData.get("withDefaultServices") === "on";

  const id = await tenantQuery(async (tx) => {
    const [p] = await tx
      .insert(properties)
      .values({ tenantId: workspace.id, ...parsed.data })
      .returning({ id: properties.id });
    if (withDefaults) {
      await tx.insert(services).values(
        DEFAULT_SERVICES.map((s, i) => ({ ...s, tenantId: workspace.id, propertyId: p.id, sortOrder: i + 1 })),
      );
    }
    return p.id;
  });

  redirect(`/app/properties/${id}`);
}

export async function updateProperty(propertyId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  await requireRole(...EDITORS);
  const id = z.uuid().parse(propertyId);
  const parsed = propertySchema.safeParse(read(formData, PROPERTY_FIELDS));
  if (!parsed.success) return invalid(parsed.error, formData);

  const updated = await tenantQuery((tx) =>
    tx.update(properties).set(parsed.data).where(eq(properties.id, id)).returning({ id: properties.id }),
  );
  if (updated.length === 0) return { error: "Không tìm thấy nhà này." };
  redirect(`/app/properties/${id}`);
}

/* -------------------------------- rooms -------------------------------- */

const roomSchema = z.object({
  code: z.string().trim().min(1, "Nhập mã phòng.").max(20, "Tối đa 20 ký tự."),
  floor: optionalNumber({ min: -5, max: 200, int: true, label: "Tầng" }),
  areaM2: optionalNumber({ min: 1, max: 1000, label: "Diện tích" }),
  baseRent: money("Giá thuê"),
  maxOccupants: optionalNumber({ min: 1, max: 50, int: true, label: "Số người tối đa" }),
  status: z
    .enum(["vacant", "reserved", "maintenance", "occupied"])
    .or(z.literal("").transform(() => "vacant" as const)),
  notes: optionalText(1000),
});
const ROOM_FIELDS = ["code", "floor", "areaM2", "baseRent", "maxOccupants", "status", "notes"];

function roomCodeTaken(formData: FormData): FormState {
  return { fieldErrors: { code: "Nhà này đã có phòng mang mã này." }, values: formValues(formData) };
}

export async function createRoom(propertyId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const { workspace } = await requireRole(...EDITORS);
  const pid = z.uuid().parse(propertyId);
  const parsed = roomSchema.safeParse({ ...read(formData, ROOM_FIELDS), status: "" });
  if (!parsed.success) return invalid(parsed.error, formData);

  try {
    await tenantQuery((tx) =>
      tx.insert(rooms).values({ ...parsed.data, status: "vacant", tenantId: workspace.id, propertyId: pid }),
    );
  } catch (err) {
    if (isUniqueViolation(err, "rooms_propertyId_code_unique")) return roomCodeTaken(formData);
    if (isForeignKeyViolation(err)) return { error: "Không tìm thấy nhà này." };
    throw err;
  }
  refresh();
  return { message: `Đã thêm phòng ${parsed.data.code}.` };
}

const bulkSchema = z
  .object({
    prefix: z.string().trim().max(5, "Tiền tố tối đa 5 ký tự."),
    floorFrom: requiredInt({ min: 0, max: 99, label: "Tầng bắt đầu" }),
    floorTo: requiredInt({ min: 0, max: 99, label: "Tầng kết thúc" }),
    perFloor: requiredInt({ min: 1, max: 50, label: "Số phòng mỗi tầng" }),
    baseRent: money("Giá thuê"),
  })
  .refine((v) => v.floorTo >= v.floorFrom, { path: ["floorTo"], message: "Tầng kết thúc phải ≥ tầng bắt đầu." })
  .refine((v) => (v.floorTo - v.floorFrom + 1) * v.perFloor <= 300, {
    path: ["perFloor"],
    message: "Tối đa 300 phòng mỗi lần.",
  });

/** Room codes like P101..P105, P201..P205 (floor number + 2-digit index). */
function bulkCodes(prefix: string, floorFrom: number, floorTo: number, perFloor: number) {
  const out: { code: string; floor: number }[] = [];
  for (let f = floorFrom; f <= floorTo; f++) {
    for (let i = 1; i <= perFloor; i++) out.push({ code: `${prefix}${f}${String(i).padStart(2, "0")}`, floor: f });
  }
  return out;
}

export async function bulkCreateRooms(propertyId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const { workspace } = await requireRole(...EDITORS);
  const pid = z.uuid().parse(propertyId);
  const parsed = bulkSchema.safeParse(read(formData, ["prefix", "floorFrom", "floorTo", "perFloor", "baseRent"]));
  if (!parsed.success) return invalid(parsed.error, formData);
  const { prefix, floorFrom, floorTo, perFloor, baseRent } = parsed.data;
  const codes = bulkCodes(prefix, floorFrom, floorTo, perFloor);

  let created: number;
  try {
    created = await tenantQuery(async (tx) => {
      const rows = await tx
        .insert(rooms)
        .values(codes.map((c) => ({ ...c, baseRent, tenantId: workspace.id, propertyId: pid })))
        .onConflictDoNothing({ target: [rooms.propertyId, rooms.code] })
        .returning({ id: rooms.id });
      return rows.length;
    });
  } catch (err) {
    if (isForeignKeyViolation(err)) return { error: "Không tìm thấy nhà này." };
    throw err;
  }

  refresh();
  const skipped = codes.length - created;
  const range = `${codes[0].code}–${codes.at(-1)!.code}`;
  return {
    message:
      `Đã thêm ${created} phòng (${range}).` + (skipped ? ` Bỏ qua ${skipped} phòng vì đã có mã trùng.` : ""),
  };
}

export async function updateRoom(roomId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  await requireRole(...EDITORS);
  const id = z.uuid().parse(roomId);
  const parsed = roomSchema.safeParse(read(formData, ROOM_FIELDS));
  if (!parsed.success) return invalid(parsed.error, formData);

  let propertyId: string | undefined;
  try {
    propertyId = await tenantQuery(async (tx) => {
      const [current] = await tx.select({ status: rooms.status, propertyId: rooms.propertyId }).from(rooms).where(eq(rooms.id, id));
      if (!current) return undefined;
      // "Occupied" follows contracts: it is set and cleared there, not by hand.
      const status =
        current.status === "occupied" ? "occupied" : parsed.data.status === "occupied" ? current.status : parsed.data.status;
      await tx.update(rooms).set({ ...parsed.data, status }).where(eq(rooms.id, id));
      return current.propertyId;
    });
  } catch (err) {
    if (isUniqueViolation(err, "rooms_propertyId_code_unique")) return roomCodeTaken(formData);
    throw err;
  }
  if (!propertyId) return { error: "Không tìm thấy phòng này." };
  redirect(`/app/properties/${propertyId}`);
}

export async function deleteRoom(roomId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  await requireRole(...EDITORS);
  const id = z.uuid().parse(roomId);
  if (formData.get("confirm") !== "on") return { error: "Đánh dấu ô xác nhận để xóa phòng." };

  let propertyId: string | undefined;
  try {
    propertyId = await tenantQuery(async (tx) => {
      const [row] = await tx.delete(rooms).where(eq(rooms.id, id)).returning({ propertyId: rooms.propertyId });
      return row?.propertyId;
    });
  } catch (err) {
    if (isForeignKeyViolation(err)) {
      return { error: "Phòng đã có hợp đồng hoặc hóa đơn nên không xóa được. Hãy chuyển sang trạng thái “Đang sửa” nếu không cho thuê nữa." };
    }
    throw err;
  }
  if (!propertyId) return { error: "Không tìm thấy phòng này." };
  redirect(`/app/properties/${propertyId}`);
}

/* ------------------------------- services ------------------------------ */

const kinds = Object.keys(SERVICE_KIND) as [keyof typeof SERVICE_KIND, ...(keyof typeof SERVICE_KIND)[]];
const methods = Object.keys(CALC_METHOD) as [keyof typeof CALC_METHOD, ...(keyof typeof CALC_METHOD)[]];

const serviceSchema = z
  .object({
    name: z.string().trim().min(1, "Nhập tên dịch vụ.").max(50, "Tối đa 50 ký tự."),
    kind: z.enum(kinds, "Chọn loại dịch vụ."),
    calcMethod: z.enum(methods, "Chọn cách tính."),
    unitName: z.string().trim().min(1, "Nhập đơn vị, vd: kWh, người, xe.").max(20),
    unitPrice: z.string(),
    tiers: z.string(),
    isDefault: checkbox,
    isActive: checkbox,
  })
  .transform((v, ctx) => {
    let tiers = null;
    let unitPrice = 0;
    if (v.calcMethod === "metered_tiered") {
      const r = parseTiers(v.tiers);
      if ("error" in r) {
        ctx.addIssue({ code: "custom", path: ["tiers"], message: r.error });
        return z.NEVER;
      }
      tiers = r.tiers;
    } else {
      const n = parseVnd(v.unitPrice);
      if (n === null) {
        ctx.addIssue({ code: "custom", path: ["unitPrice"], message: "Đơn giá không hợp lệ. Ví dụ: 3.500 hoặc 100k." });
        return z.NEVER;
      }
      unitPrice = n;
    }
    return { ...v, unitPrice, tiers };
  });
const SERVICE_FIELDS = ["name", "kind", "calcMethod", "unitName", "unitPrice", "tiers", "isDefault", "isActive"];

export async function createService(propertyId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const { workspace } = await requireRole(...EDITORS);
  const pid = z.uuid().parse(propertyId);
  const parsed = serviceSchema.safeParse({ ...read(formData, SERVICE_FIELDS), isActive: "on" });
  if (!parsed.success) return invalid(parsed.error, formData);

  try {
    await tenantQuery((tx) => tx.insert(services).values({ ...parsed.data, tenantId: workspace.id, propertyId: pid }));
  } catch (err) {
    if (isForeignKeyViolation(err)) return { error: "Không tìm thấy nhà này." };
    throw err;
  }
  refresh();
  return { message: `Đã thêm dịch vụ ${parsed.data.name}.` };
}

export async function updateService(serviceId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  await requireRole(...EDITORS);
  const id = z.uuid().parse(serviceId);
  const parsed = serviceSchema.safeParse(read(formData, SERVICE_FIELDS));
  if (!parsed.success) return invalid(parsed.error, formData);

  const [row] = await tenantQuery((tx) =>
    tx
      .update(services)
      .set(parsed.data)
      .where(eq(services.id, id))
      .returning({ propertyId: services.propertyId }),
  );
  if (!row) return { error: "Không tìm thấy dịch vụ này." };
  redirect(`/app/properties/${row.propertyId}#services`);
}
