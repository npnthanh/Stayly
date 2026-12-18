"use server";

import { and, eq, isNull, like, sql } from "drizzle-orm";
import { refresh } from "next/cache";
import { z } from "zod";
import type { Tx } from "@/db";
import { contractMembers, contractServices, contracts, renters, rooms, services } from "@/db/schema";
import { requireRole, requireWorkspace, tenantQuery } from "@/lib/auth/dal";
import { audit } from "@/lib/audit";
import { isUniqueViolation } from "@/lib/db-errors";
import { invalid, money, optionalDate, optionalText, read, requiredDate, requiredInt } from "@/lib/form-fields";
import { formValues } from "@/lib/forms";
import { parseVnd } from "@/lib/money";
import { generatePublicToken } from "@/lib/payments/reference";
import { contractCode, formatDate, normalizeIdNumber, normalizePhone } from "@/lib/renters/normalize";
import { canStoreIdNumbers, decryptIdNumber, encryptIdNumber } from "@/lib/renters/pii";
import { todayInVietnam } from "@/lib/time";
import type { FormState } from "./form-state";

/*
 * Every action re-checks session and role, and writes through tenantQuery (RLS).
 * Ids from the client are validated as UUIDs and then only ever matched inside
 * the current workspace, so a tampered id finds nothing.
 */

const EDITORS = ["owner", "manager"] as const;

/** A message for the landlord; `field` puts it under that input instead of on top of the form. */
class UserError extends Error {
  constructor(message: string, readonly field?: string) {
    super(message);
  }
}

function userErrorState(err: UserError, formData: FormData): FormState {
  const values = formValues(formData);
  return err.field ? { fieldErrors: { [err.field]: err.message }, values } : { error: err.message, values };
}

function checkCapacity(occupants: number, maxOccupants: number | null, roomCode: string) {
  if (maxOccupants && occupants > maxOccupants) {
    throw new UserError(`Phòng ${roomCode} tối đa ${maxOccupants} người.`, "occupants");
  }
}

/* ------------------------------ renter fields ----------------------------- */

const renterSchema = z.object({
  fullName: z.string().trim().min(2, "Nhập họ tên người thuê.").max(100),
  phone: z.string().transform((v, ctx) => {
    if (!v.trim()) return null;
    const p = normalizePhone(v);
    if (!p) {
      ctx.addIssue({ code: "custom", message: "Số điện thoại không hợp lệ." });
      return z.NEVER;
    }
    return p;
  }),
  idNumber: z.string().transform((v, ctx) => {
    if (!v.trim()) return null;
    const n = normalizeIdNumber(v);
    if (!n) {
      ctx.addIssue({ code: "custom", message: "Số CCCD gồm 12 chữ số (CMND cũ: 9 chữ số)." });
      return z.NEVER;
    }
    return n;
  }),
  dateOfBirth: optionalDate("Ngày sinh"),
  idIssuedDate: optionalDate("Ngày cấp"),
  permanentAddress: optionalText(300),
  email: z
    .string()
    .trim()
    .transform((v, ctx) => {
      if (!v) return null;
      if (!z.email().safeParse(v).success) {
        ctx.addIssue({ code: "custom", message: "Email không hợp lệ." });
        return z.NEVER;
      }
      return v.toLowerCase();
    }),
  notes: optionalText(1000),
  /** "on" when the landlord confirms the renter agreed to their ID number being stored. */
  idConsent: z.string(),
  /** "on" to erase the stored ID number (edit form only). */
  clearIdNumber: z.string(),
}).superRefine((v, ctx) => {
  if (v.idNumber && v.idConsent !== "on") {
    ctx.addIssue({ code: "custom", path: ["idConsent"], message: "Xác nhận người thuê đã đồng ý cho lưu số CCCD, hoặc để trống ô CCCD." });
  }
});
const RENTER_FIELDS = ["fullName", "phone", "idNumber", "dateOfBirth", "idIssuedDate", "permanentAddress", "email", "notes", "idConsent", "clearIdNumber"];

/** Renter fields are prefixed "r_" inside the contract form. */
function readRenter(formData: FormData, prefix = "") {
  const raw = read(formData, RENTER_FIELDS.map((f) => prefix + f));
  return Object.fromEntries(RENTER_FIELDS.map((f) => [f, raw[prefix + f]]));
}

/**
 * Columns to write. A new ID number is stored with who confirmed the renter's consent and
 * when (proof under the Personal Data Protection Law); "clear" erases the stored number.
 */
function renterValues(data: z.infer<typeof renterSchema>, userId: string) {
  const { idNumber, clearIdNumber, ...withConsent } = data;
  const { idConsent, ...rest } = withConsent;
  void idConsent; // checked by the schema; not a column
  if (idNumber) return { ...rest, ...encryptIdNumber(idNumber), idConsentAt: new Date(), idConsentBy: userId };
  if (clearIdNumber === "on") return { ...rest, idNumberEncrypted: null, idNumberLast4: null, idConsentAt: null, idConsentBy: null };
  return rest;
}

function prefixErrors(errors: Record<string, string>, prefix: string) {
  return Object.fromEntries(Object.entries(errors).map(([k, v]) => [prefix + k, v]));
}

/* ------------------------------ contract terms ---------------------------- */

const termsSchema = z
  .object({
    startDate: requiredDate("Ngày bắt đầu"),
    endDate: optionalDate("Ngày kết thúc"),
    rentAmount: money("Giá thuê"),
    depositAmount: money("Tiền cọc"),
    occupants: requiredInt({ min: 1, max: 50, label: "Số người ở" }),
    notes: optionalText(2000),
  })
  .refine((v) => !v.endDate || v.endDate > v.startDate, {
    path: ["endDate"],
    message: "Ngày kết thúc phải sau ngày bắt đầu.",
  });
const TERMS_FIELDS = ["startDate", "endDate", "rentAmount", "depositAmount", "occupants", "notes"];

type ServicePick = { serviceId: string; quantity: number; unitPriceOverride: number | null };

/**
 * Services ticked in the form: svc_<id>=on, qty_<id>=<n>, price_<id>=<override>.
 * Only services of the room's property are accepted.
 */
function readServices(formData: FormData, allowed: Set<string>): ServicePick[] | { error: string } {
  const picks: ServicePick[] = [];
  for (const [key, value] of formData) {
    if (!key.startsWith("svc_") || value !== "on") continue;
    const id = key.slice(4);
    if (!allowed.has(id)) return { error: "Dịch vụ không thuộc nhà của phòng này." };
    const qtyRaw = String(formData.get(`qty_${id}`) ?? "1").trim() || "1";
    const quantity = Number(qtyRaw);
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 50) {
      return { error: "Số lượng dịch vụ phải là số nguyên từ 1 đến 50." };
    }
    const priceRaw = String(formData.get(`price_${id}`) ?? "").trim();
    const unitPriceOverride = priceRaw ? parseVnd(priceRaw) : null;
    if (priceRaw && unitPriceOverride === null) return { error: `Giá riêng "${priceRaw}" không hợp lệ.` };
    picks.push({ serviceId: id, quantity, unitPriceOverride });
  }
  return picks;
}

async function propertyServiceIds(tx: Tx, propertyId: string): Promise<Set<string>> {
  const rows = await tx
    .select({ id: services.id })
    .from(services)
    .where(and(eq(services.propertyId, propertyId), eq(services.isActive, true)));
  return new Set(rows.map((r) => r.id));
}

/**
 * Next code for this workspace and year, e.g. HD-2026-0008: highest number + 1 (not a
 * count, which would collide forever once there is a gap). RLS limits it to this workspace.
 */
async function nextContractCode(tx: Tx, year: number): Promise<string> {
  const [{ max }] = await tx
    .select({ max: sql<number>`coalesce(max(nullif(split_part(${contracts.code}, '-', 3), '')::int), 0)` })
    .from(contracts)
    .where(like(contracts.code, `HD-${year}-%`));
  return contractCode(year, Number(max) + 1);
}

/* -------------------------------- create -------------------------------- */

export async function createContract(_prev: FormState, formData: FormData): Promise<FormState> {
  const { session, workspace } = await requireRole(...EDITORS);
  const tenantId = workspace.id;

  const roomId = z.uuid().safeParse(formData.get("roomId"));
  if (!roomId.success) return { fieldErrors: { roomId: "Chọn phòng." }, values: formValues(formData) };

  const terms = termsSchema.safeParse(read(formData, TERMS_FIELDS));
  const mode = formData.get("renterMode") === "existing" ? "existing" : "new";
  const existingId = z.uuid().safeParse(formData.get("existingRenterId"));
  const renter = mode === "new" ? renterSchema.safeParse(readRenter(formData, "r_")) : null;

  // Collect every field error at once so the landlord fixes the form in one pass.
  const fieldErrors: Record<string, string> = {};
  if (!terms.success) Object.assign(fieldErrors, invalid(terms.error, formData)?.fieldErrors);
  if (renter && !renter.success) Object.assign(fieldErrors, prefixErrors(invalid(renter.error, formData)?.fieldErrors ?? {}, "r_"));
  if (mode === "existing" && !existingId.success) fieldErrors.existingRenterId = "Chọn người thuê.";
  if (renter?.success && renter.data.idNumber && !canStoreIdNumbers()) {
    fieldErrors.r_idNumber = "Chưa cấu hình khóa mã hóa nên chưa lưu được CCCD. Để trống ô này.";
  }
  if (Object.keys(fieldErrors).length || !terms.success) return { fieldErrors, values: formValues(formData) };

  let created: { id: string; code: string };
  try {
    created = await withRetryOnCodeClash(() =>
      tenantQuery(async (tx) => {
        const [room] = await tx
          .select({ id: rooms.id, status: rooms.status, propertyId: rooms.propertyId, code: rooms.code, maxOccupants: rooms.maxOccupants })
          .from(rooms)
          .where(eq(rooms.id, roomId.data))
          .for("update");
        if (!room) throw new UserError("Không tìm thấy phòng này.");
        if (room.status === "occupied") throw new UserError(`Phòng ${room.code} đang có hợp đồng.`);
        if (room.status === "maintenance") throw new UserError(`Phòng ${room.code} đang sửa. Đổi trạng thái phòng trước.`);
        checkCapacity(terms.data.occupants, room.maxOccupants, room.code);

        const picks = readServices(formData, await propertyServiceIds(tx, room.propertyId));
        if ("error" in picks) throw new UserError(picks.error);

        let renterId: string;
        if (mode === "existing") {
          const [r] = await tx.select({ id: renters.id }).from(renters).where(eq(renters.id, existingId.data!));
          if (!r) throw new UserError("Không tìm thấy người thuê này.");
          renterId = r.id;
        } else {
          const [r] = await tx
            .insert(renters)
            .values({ tenantId, ...renterValues(renter!.data!, session.user.id) })
            .returning({ id: renters.id });
          renterId = r.id;
        }

        const year = Number(todayInVietnam().slice(0, 4));
        const [c] = await tx
          .insert(contracts)
          .values({ tenantId, roomId: room.id, code: await nextContractCode(tx, year), status: "active", ...terms.data })
          .returning({ id: contracts.id, code: contracts.code });

        await tx.insert(contractMembers).values({
          tenantId,
          contractId: c.id,
          renterId,
          isPrimary: true,
          joinedOn: terms.data.startDate,
        });
        if (picks.length) {
          await tx.insert(contractServices).values(picks.map((p) => ({ tenantId, contractId: c.id, ...p })));
        }
        await tx.update(rooms).set({ status: "occupied" }).where(eq(rooms.id, room.id));
        await audit(tx, { tenantId, actorUserId: session.user.id, action: "contract.create", entity: "contract", entityId: c.id, data: { code: c.code } });
        return { id: c.id, code: c.code };
      }),
    );
  } catch (err) {
    if (err instanceof UserError) return userErrorState(err, formData);
    if (isUniqueViolation(err, "contracts_one_active_per_room")) {
      return { error: "Phòng này vừa được tạo hợp đồng khác.", values: formValues(formData) };
    }
    throw err;
  }

  refresh();
  const message = `Đã tạo hợp đồng ${created.code}.`;
  if (formData.get("_modal") === "1") return { message };
  return { message, redirectTo: `/app/contracts/${created.id}` };
}

/** Two contracts created at the same moment can pick the same code; retry with the next one. */
async function withRetryOnCodeClash<T>(fn: () => Promise<T>): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await fn();
    } catch (err) {
      if (attempt < 3 && isUniqueViolation(err, "contracts_tenantId_code_unique")) continue;
      throw err;
    }
  }
}

/* --------------------------------- edit --------------------------------- */

export async function updateContract(contractId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const { session, workspace } = await requireRole(...EDITORS);
  const id = z.uuid().parse(contractId);
  const terms = termsSchema.safeParse(read(formData, TERMS_FIELDS));
  if (!terms.success) return invalid(terms.error, formData);

  try {
    await tenantQuery(async (tx) => {
      const [c] = await tx
        .select({ status: contracts.status, propertyId: rooms.propertyId, roomCode: rooms.code, maxOccupants: rooms.maxOccupants })
        .from(contracts)
        .innerJoin(rooms, eq(rooms.id, contracts.roomId))
        .where(eq(contracts.id, id));
      if (!c) throw new UserError("Không tìm thấy hợp đồng này.");
      if (c.status !== "active") throw new UserError("Chỉ sửa được hợp đồng đang hiệu lực.");
      checkCapacity(terms.data.occupants, c.maxOccupants, c.roomCode);

      const picks = readServices(formData, await propertyServiceIds(tx, c.propertyId));
      if ("error" in picks) throw new UserError(picks.error);

      await tx.update(contracts).set(terms.data).where(eq(contracts.id, id));
      await tx.delete(contractServices).where(eq(contractServices.contractId, id));
      if (picks.length) {
        await tx.insert(contractServices).values(picks.map((p) => ({ tenantId: workspace.id, contractId: id, ...p })));
      }
      await audit(tx, { tenantId: workspace.id, actorUserId: session.user.id, action: "contract.update", entity: "contract", entityId: id });
    });
  } catch (err) {
    if (err instanceof UserError) return userErrorState(err, formData);
    throw err;
  }
  refresh();
  const message = "Đã cập nhật hợp đồng.";
  if (formData.get("_modal") === "1") return { message };
  return { message, redirectTo: `/app/contracts/${id}` };
}

/* ---------------------------------- end --------------------------------- */

const endSchema = z.object({
  moveOutDate: requiredDate("Ngày trả phòng"),
  reason: optionalText(500),
});

export async function endContract(contractId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const { session, workspace } = await requireRole(...EDITORS);
  const id = z.uuid().parse(contractId);
  const parsed = endSchema.safeParse(read(formData, ["moveOutDate", "reason"]));
  if (!parsed.success) return invalid(parsed.error, formData);
  const { moveOutDate, reason } = parsed.data;

  try {
    await tenantQuery(async (tx) => {
      const [c] = await tx
        .select({ status: contracts.status, startDate: contracts.startDate, roomId: contracts.roomId, notes: contracts.notes })
        .from(contracts)
        .where(eq(contracts.id, id))
        .for("update");
      if (!c) throw new UserError("Không tìm thấy hợp đồng này.");
      if (c.status !== "active") throw new UserError("Hợp đồng này đã kết thúc.");
      if (moveOutDate < c.startDate) throw new UserError("Ngày trả phòng không được trước ngày bắt đầu hợp đồng.", "moveOutDate");

      const notes = reason ? [c.notes, `Kết thúc ${formatDate(moveOutDate)}: ${reason}`].filter(Boolean).join("\n") : c.notes;
      await tx.update(contracts).set({ status: "ended", moveOutDate, notes }).where(eq(contracts.id, id));
      await tx
        .update(contractMembers)
        .set({ leftOn: moveOutDate })
        .where(and(eq(contractMembers.contractId, id), isNull(contractMembers.leftOn)));
      await tx.update(rooms).set({ status: "vacant" }).where(eq(rooms.id, c.roomId));
      await audit(tx, { tenantId: workspace.id, actorUserId: session.user.id, action: "contract.end", entity: "contract", entityId: id, data: { moveOutDate } });
    });
  } catch (err) {
    if (err instanceof UserError) return userErrorState(err, formData);
    throw err;
  }
  refresh();
  return { message: "Đã kết thúc hợp đồng. Phòng đã chuyển về trống." };
}

/* -------------------------------- members ------------------------------- */

export async function addMember(contractId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const { session, workspace } = await requireRole(...EDITORS);
  const id = z.uuid().parse(contractId);
  const mode = formData.get("renterMode") === "existing" ? "existing" : "new";

  let renterData: z.infer<typeof renterSchema> | null = null;
  let existingId: string | null = null;
  if (mode === "new") {
    const parsed = renterSchema.safeParse(readRenter(formData, "r_"));
    if (!parsed.success) {
      return { fieldErrors: prefixErrors(invalid(parsed.error, formData)?.fieldErrors ?? {}, "r_"), values: formValues(formData) };
    }
    if (parsed.data.idNumber && !canStoreIdNumbers()) {
      return { fieldErrors: { r_idNumber: "Chưa cấu hình khóa mã hóa nên chưa lưu được CCCD." }, values: formValues(formData) };
    }
    renterData = parsed.data;
  } else {
    const parsed = z.uuid().safeParse(formData.get("existingRenterId"));
    if (!parsed.success) return { fieldErrors: { existingRenterId: "Chọn người thuê." }, values: formValues(formData) };
    existingId = parsed.data;
  }

  try {
    await tenantQuery(async (tx) => {
      const [c] = await tx.select({ status: contracts.status }).from(contracts).where(eq(contracts.id, id));
      if (!c) throw new UserError("Không tìm thấy hợp đồng này.");
      if (c.status !== "active") throw new UserError("Hợp đồng đã kết thúc.");

      let renterId = existingId;
      if (renterData) {
        const [r] = await tx.insert(renters).values({ tenantId: workspace.id, ...renterValues(renterData, session.user.id) }).returning({ id: renters.id });
        renterId = r.id;
      } else {
        const [r] = await tx.select({ id: renters.id }).from(renters).where(eq(renters.id, renterId!));
        if (!r) throw new UserError("Không tìm thấy người thuê này.");
      }

      const [existing] = await tx
        .select({ id: contractMembers.id, leftOn: contractMembers.leftOn })
        .from(contractMembers)
        .where(and(eq(contractMembers.contractId, id), eq(contractMembers.renterId, renterId!)));
      if (existing && !existing.leftOn) throw new UserError("Người này đã có trong hợp đồng.");
      if (existing) {
        // Moved back in: reopen the membership instead of a duplicate row.
        await tx.update(contractMembers).set({ leftOn: null, joinedOn: todayInVietnam() }).where(eq(contractMembers.id, existing.id));
      } else {
        await tx.insert(contractMembers).values({ tenantId: workspace.id, contractId: id, renterId: renterId!, joinedOn: todayInVietnam() });
      }
      await audit(tx, { tenantId: workspace.id, actorUserId: session.user.id, action: "contract.add_member", entity: "contract", entityId: id, data: { renterId } });
    });
  } catch (err) {
    if (err instanceof UserError) return userErrorState(err, formData);
    throw err;
  }
  refresh();
  return { message: "Đã thêm người ở cùng. Nhớ cập nhật số người ở nếu nước tính theo đầu người." };
}

export async function removeMember(contractId: string, memberId: string): Promise<FormState> {
  const { session, workspace } = await requireRole(...EDITORS);
  const id = z.uuid().parse(contractId);
  const mid = z.uuid().parse(memberId);
  await tenantQuery(async (tx) => {
    // The primary renter signs the contract and cannot be removed; end the contract instead.
    await tx
      .update(contractMembers)
      .set({ leftOn: todayInVietnam() })
      .where(and(eq(contractMembers.id, mid), eq(contractMembers.contractId, id), eq(contractMembers.isPrimary, false)));
    await audit(tx, { tenantId: workspace.id, actorUserId: session.user.id, action: "contract.remove_member", entity: "contract", entityId: id, data: { memberId: mid } });
  });
  refresh();
  return { message: "Đã ghi nhận người ở cùng chuyển đi." };
}

/* ----------------------------- renter portal ---------------------------- */

/**
 * Turns the renter's page (/r/<token>) on, or gives it a new link: "rotate" makes
 * any link already sent stop working, e.g. when a renter's phone changes hands.
 */
export async function setPortalLink(contractId: string, mode: "create" | "rotate"): Promise<FormState> {
  const { session, workspace } = await requireRole(...EDITORS);
  const id = z.uuid().parse(contractId);
  const result = await tenantQuery(async (tx) => {
    const [c] = await tx
      .select({ status: contracts.status, portalToken: contracts.portalToken })
      .from(contracts)
      .where(eq(contracts.id, id))
      .for("update");
    if (!c) return { error: "Không tìm thấy hợp đồng này." };
    if (c.status === "draft") return { error: "Hợp đồng nháp chưa có trang cho người thuê." };
    if (mode === "create" && c.portalToken) return { message: "Link đã có sẵn." };

    await tx.update(contracts).set({ portalToken: generatePublicToken() }).where(eq(contracts.id, id));
    await audit(tx, {
      tenantId: workspace.id,
      actorUserId: session.user.id,
      action: mode === "create" ? "contract.portal_link_create" : "contract.portal_link_rotate",
      entity: "contract",
      entityId: id,
    });
    return { message: mode === "create" ? "Đã tạo link." : "Đã đổi link. Link cũ không mở được nữa." };
  });
  refresh();
  return result;
}

/** Turns the renter's page off: the link stops working until a new one is created. */
export async function disablePortalLink(contractId: string): Promise<FormState> {
  const { session, workspace } = await requireRole(...EDITORS);
  const id = z.uuid().parse(contractId);
  await tenantQuery(async (tx) => {
    const off = await tx
      .update(contracts)
      .set({ portalToken: null })
      .where(and(eq(contracts.id, id), sql`${contracts.portalToken} is not null`))
      .returning({ id: contracts.id });
    if (off.length) {
      await audit(tx, { tenantId: workspace.id, actorUserId: session.user.id, action: "contract.portal_link_disable", entity: "contract", entityId: id });
    }
  });
  refresh();
  return { message: "Đã tắt link." };
}

/* -------------------------------- renters ------------------------------- */

export async function updateRenter(renterId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const { session, workspace } = await requireRole(...EDITORS);
  const id = z.uuid().parse(renterId);
  const parsed = renterSchema.safeParse(readRenter(formData));
  if (!parsed.success) return invalid(parsed.error, formData);
  if (parsed.data.idNumber && !canStoreIdNumbers()) {
    return { fieldErrors: { idNumber: "Chưa cấu hình khóa mã hóa nên chưa lưu được CCCD." }, values: formValues(formData) };
  }

  // A blank CCCD field means "keep the stored number": it is never sent to the browser.
  const updated = await tenantQuery(async (tx) => {
    const rows = await tx.update(renters).set(renterValues(parsed.data, session.user.id)).where(eq(renters.id, id)).returning({ id: renters.id });
    if (rows.length) {
      await audit(tx, {
        tenantId: workspace.id,
        actorUserId: session.user.id,
        action: "renter.update",
        entity: "renter",
        entityId: id,
        data: { idNumberChanged: Boolean(parsed.data.idNumber), idNumberCleared: !parsed.data.idNumber && parsed.data.clearIdNumber === "on" },
      });
    }
    return rows.length;
  });
  if (!updated) return { error: "Không tìm thấy người thuê này." };
  refresh();
  return { message: "Đã lưu thông tin người thuê." };
}

/** Shows the full CCCD number once, and records who looked at it (Nghị định 13/2023). */
export async function revealIdNumber(renterId: string): Promise<{ idNumber?: string; error?: string }> {
  const { session, workspace } = await requireWorkspace();
  if (workspace.role === "staff") return { error: "Chỉ chủ hoặc quản lý được xem số CCCD đầy đủ." };
  const id = z.uuid().parse(renterId);

  return tenantQuery(async (tx) => {
    const [r] = await tx.select({ enc: renters.idNumberEncrypted }).from(renters).where(eq(renters.id, id));
    if (!r?.enc) return { error: "Chưa có số CCCD." };
    await audit(tx, { tenantId: workspace.id, actorUserId: session.user.id, action: "renter.reveal_id_number", entity: "renter", entityId: id });
    return { idNumber: decryptIdNumber(r.enc) };
  });
}
