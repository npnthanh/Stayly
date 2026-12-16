/** Vietnamese labels for enums, shared by forms and lists. */

export const ROOM_STATUS = {
  vacant: { label: "Trống", tone: "bg-emerald-50 text-emerald-800 ring-emerald-600/20" },
  occupied: { label: "Đang thuê", tone: "bg-sky-50 text-sky-800 ring-sky-600/20" },
  reserved: { label: "Đã cọc", tone: "bg-amber-50 text-amber-800 ring-amber-600/20" },
  maintenance: { label: "Đang sửa", tone: "bg-zinc-100 text-zinc-700 ring-zinc-500/20" },
} as const;

export type RoomStatus = keyof typeof ROOM_STATUS;

export const SERVICE_KIND = {
  electricity: "Điện",
  water: "Nước",
  internet: "Internet",
  parking: "Gửi xe",
  other: "Khác",
} as const;

export const CALC_METHOD = {
  metered: { label: "Theo chỉ số đồng hồ", hint: "(số mới − số cũ) × đơn giá" },
  metered_tiered: { label: "Theo chỉ số, giá bậc thang", hint: "như cách EVN tính điện sinh hoạt" },
  per_person: { label: "Theo số người ở", hint: "đơn giá × số người trong hợp đồng" },
  per_room: { label: "Cố định mỗi phòng", hint: "mỗi phòng một khoản như nhau" },
  per_unit: { label: "Theo số lượng", hint: "vd: số xe, khai báo trong hợp đồng" },
} as const;

export type CalcMethod = keyof typeof CALC_METHOD;

/** Services created with a new property; the landlord edits prices afterwards. */
export const DEFAULT_SERVICES = [
  { name: "Điện", kind: "electricity", calcMethod: "metered", unitName: "kWh", unitPrice: 3_500, isDefault: true },
  { name: "Nước", kind: "water", calcMethod: "per_person", unitName: "người", unitPrice: 100_000, isDefault: true },
  { name: "Internet", kind: "internet", calcMethod: "per_room", unitName: "phòng", unitPrice: 100_000, isDefault: true },
  { name: "Gửi xe", kind: "parking", calcMethod: "per_unit", unitName: "xe", unitPrice: 100_000, isDefault: false },
] as const;
