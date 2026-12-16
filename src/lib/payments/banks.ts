/**
 * Banks on NAPAS 247 that accept VietQR transfers, by their NAPAS BIN.
 * Pure data, safe on client and server.
 */
export const BANKS = [
  { bin: "970436", name: "Vietcombank" },
  { bin: "970415", name: "VietinBank" },
  { bin: "970418", name: "BIDV" },
  { bin: "970405", name: "Agribank" },
  { bin: "970407", name: "Techcombank" },
  { bin: "970422", name: "MB Bank" },
  { bin: "970416", name: "ACB" },
  { bin: "970432", name: "VPBank" },
  { bin: "970423", name: "TPBank" },
  { bin: "970403", name: "Sacombank" },
  { bin: "970441", name: "VIB" },
  { bin: "970437", name: "HDBank" },
  { bin: "970443", name: "SHB" },
  { bin: "970448", name: "OCB" },
  { bin: "970426", name: "MSB" },
  { bin: "970440", name: "SeABank" },
  { bin: "970431", name: "Eximbank" },
  { bin: "970449", name: "LPBank" },
  { bin: "970428", name: "Nam A Bank" },
  { bin: "970409", name: "Bac A Bank" },
  { bin: "970412", name: "PVcomBank" },
  { bin: "970425", name: "ABBANK" },
  { bin: "970419", name: "NCB" },
  { bin: "970452", name: "Kienlongbank" },
  { bin: "970454", name: "BVBank" },
  { bin: "970427", name: "VietABank" },
  { bin: "970438", name: "BaoViet Bank" },
  { bin: "970430", name: "PGBank" },
  { bin: "970400", name: "Saigonbank" },
] as const;

export function bankByBin(bin: string) {
  return BANKS.find((b) => b.bin === bin) ?? null;
}

/**
 * Account holder name as banks print it: uppercase, no diacritics, single spaces.
 * "Nguyễn Văn Chủ  trọ" → "NGUYEN VAN CHU TRO".
 */
export function normalizeAccountName(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toUpperCase()
    .replace(/[^A-Z0-9 ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Account numbers are digits only (spaces and dashes typed by people are removed). */
export function normalizeAccountNumber(input: string): string | null {
  const digits = input.replace(/[\s.-]/g, "");
  return /^\d{6,19}$/.test(digits) ? digits : null;
}
