export const INVOICE_STATUS = {
  draft: { label: "Nháp", tone: "bg-zinc-100 text-zinc-700 ring-zinc-500/20" },
  issued: { label: "Chưa thu", tone: "bg-amber-50 text-amber-800 ring-amber-600/20" },
  partially_paid: { label: "Thu một phần", tone: "bg-sky-50 text-sky-800 ring-sky-600/20" },
  paid: { label: "Đã thu", tone: "bg-emerald-50 text-emerald-800 ring-emerald-600/20" },
  void: { label: "Đã hủy", tone: "bg-red-50 text-red-700 ring-red-600/20" },
} as const;

export type InvoiceStatus = keyof typeof INVOICE_STATUS;

export const PAYMENT_METHOD = {
  cash: "Tiền mặt",
  bank_transfer: "Chuyển khoản",
  other: "Khác",
} as const;

export type PaymentMethod = keyof typeof PAYMENT_METHOD;

/** Statuses that still expect money. */
export const UNPAID_STATUSES = ["issued", "partially_paid"] as const;

/** Bank transfers received through SePay, as shown on "Tiền vào". */
export const BANK_PAYMENT_STATUS = {
  unmatched: { label: "Chưa khớp", tone: "bg-amber-50 text-amber-800 ring-amber-600/20" },
  partially_matched: { label: "Còn dư", tone: "bg-sky-50 text-sky-800 ring-sky-600/20" },
  matched: { label: "Đã khớp", tone: "bg-emerald-50 text-emerald-800 ring-emerald-600/20" },
  ignored: { label: "Bỏ qua", tone: "bg-zinc-100 text-zinc-700 ring-zinc-500/20" },
} as const;
