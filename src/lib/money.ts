/**
 * Parsing and display of VND amounts and price tiers typed by landlords.
 * Pure functions, safe on client and server.
 */

const vnd = new Intl.NumberFormat("vi-VN");

/** 3500000 → "3.500.000" */
export function formatNumber(n: number): string {
  return vnd.format(n);
}

/** 3500000 → "3.500.000 đ" */
export function formatVnd(n: number): string {
  return `${vnd.format(n)} đ`;
}

/**
 * Accepts what people actually type: "3.500.000", "3,500,000", "3500000", "3 500 000 đ",
 * and shorthands "3tr5", "3,5tr", "3.5 triệu", "500k", "500 nghìn".
 * Returns whole đồng, or null when the text is not an amount.
 */
export function parseVnd(input: string | null | undefined): number | null {
  if (input == null) return null;
  const s = input.toString().trim().toLowerCase().replace(/\s+/g, "").replace(/đ|vnd|vnđ$/g, "");
  if (!s) return null;

  // 3tr5 = 3.500.000, 2tr = 2.000.000
  const trShort = /^(\d+)tr(\d{1,3})?$/.exec(s);
  if (trShort) {
    const frac = trShort[2] ? Number(trShort[2].padEnd(3, "0")) * 1000 : 0;
    return Number(trShort[1]) * 1_000_000 + frac;
  }

  // 3,5tr / 3.5triệu / 500k / 500nghìn
  const unit = /^(\d+(?:[.,]\d+)?)(tr|triệu|trieu|k|nghìn|nghin|ngàn|ngan)$/.exec(s);
  if (unit) {
    const value = Number(unit[1].replace(",", "."));
    const mult = unit[2].startsWith("t") ? 1_000_000 : 1_000;
    return Math.round(value * mult);
  }

  // Plain number with thousands separators (. or ,) — VND has no decimals.
  if (/^\d{1,3}([.,]\d{3})+$/.test(s) || /^\d+$/.test(s)) {
    return Number(s.replace(/[.,]/g, ""));
  }
  return null;
}

export type PriceTier = { upTo: number | null; price: number };

/**
 * Price tiers from a textarea, one tier per line: "<up to> <price>".
 * The last line uses "-" or "trên" for "no limit":
 *   50 1.984
 *   100 2.050
 *   - 3.460
 */
export function parseTiers(text: string): { tiers: PriceTier[] } | { error: string } {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return { error: "Nhập ít nhất một bậc giá." };

  const tiers: PriceTier[] = [];
  let lastUpTo = 0;
  for (const [i, line] of lines.entries()) {
    const m = /^([^\s:=]+)(?:\s*[:=]\s*|\s+)(.+)$/.exec(line);
    if (!m) return { error: `Dòng ${i + 1}: cần dạng "<đến số> <giá>", ví dụ "50 1.984".` };
    const isLast = i === lines.length - 1;
    const bound = m[1].toLowerCase();
    const price = parseVnd(m[2]);
    if (price === null) return { error: `Dòng ${i + 1}: giá "${m[2]}" không hợp lệ.` };

    if (bound === "-" || bound === "trên" || bound === "tren") {
      if (!isLast) return { error: `Dòng ${i + 1}: chỉ dòng cuối mới được để "-" (không giới hạn).` };
      tiers.push({ upTo: null, price });
      continue;
    }
    const upTo = Number(bound.replace(",", "."));
    if (!Number.isFinite(upTo) || upTo <= lastUpTo) {
      return { error: `Dòng ${i + 1}: mốc "${m[1]}" phải là số lớn hơn mốc trước.` };
    }
    tiers.push({ upTo, price });
    lastUpTo = upTo;
  }
  if (tiers.at(-1)!.upTo !== null) {
    return { error: 'Dòng cuối phải là "- <giá>" cho phần vượt bậc cuối.' };
  }
  return { tiers };
}

/** Inverse of parseTiers, for prefilling the textarea. */
export function formatTiers(tiers: PriceTier[] | null | undefined): string {
  return (tiers ?? []).map((t) => `${t.upTo ?? "-"} ${formatNumber(t.price)}`).join("\n");
}
