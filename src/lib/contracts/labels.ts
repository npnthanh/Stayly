export const CONTRACT_STATUS = {
  draft: { label: "Nháp", tone: "bg-zinc-100 text-zinc-700 ring-zinc-500/20" },
  active: { label: "Đang hiệu lực", tone: "bg-emerald-50 text-emerald-800 ring-emerald-600/20" },
  ended: { label: "Đã kết thúc", tone: "bg-zinc-100 text-zinc-700 ring-zinc-500/20" },
  terminated: { label: "Chấm dứt sớm", tone: "bg-amber-50 text-amber-800 ring-amber-600/20" },
} as const;

export type ContractStatus = keyof typeof CONTRACT_STATUS;
