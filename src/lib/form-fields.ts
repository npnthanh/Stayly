import { z } from "zod";
import type { FormState } from "@/app/actions/form-state";
import { formValues, zodFieldErrors } from "@/lib/forms";
import { isIsoDate } from "@/lib/renters/normalize";
import { parseVnd } from "@/lib/money";

/** Zod field types for forms typed by landlords, with Vietnamese messages. */


export const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Tối đa ${max} ký tự.`)
    .transform((v) => v || null);

/** Empty → null; accepts "20,5" as 20.5. */
export const optionalNumber = (opts: { min: number; max: number; int?: boolean; label: string }) =>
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

export const requiredInt = (opts: { min: number; max: number; label: string }) =>
  optionalNumber({ ...opts, int: true }).transform((n, ctx) => {
    if (n === null) {
      ctx.addIssue({ code: "custom", message: `Nhập ${opts.label.toLowerCase()}.` });
      return z.NEVER;
    }
    return n;
  });

export const money = (label: string) =>
  z.string().transform((raw, ctx) => {
    const n = parseVnd(raw);
    if (n === null) {
      ctx.addIssue({ code: "custom", message: `${label} không hợp lệ. Ví dụ: 3.500.000 hoặc 3tr5.` });
      return z.NEVER;
    }
    return n;
  });

export const checkbox = z.string().transform((v) => v === "on");

/** FormData → plain object of strings; missing fields (unchecked boxes, hidden inputs) become "". */
export function read(formData: FormData, fields: string[]) {
  const out: Record<string, string> = {};
  for (const f of fields) {
    const v = formData.get(f);
    out[f] = typeof v === "string" ? v : "";
  }
  return out;
}

export function invalid(error: z.ZodError, formData: FormData): FormState {
  return { fieldErrors: zodFieldErrors(error), values: formValues(formData) };
}


/** Empty → null; otherwise a real calendar date (YYYY-MM-DD from <input type="date">). */
export const optionalDate = (label: string) =>
  z.string().transform((v, ctx) => {
    const s = v.trim();
    if (!s) return null;
    if (!isIsoDate(s)) {
      ctx.addIssue({ code: "custom", message: `${label} không hợp lệ.` });
      return z.NEVER;
    }
    return s;
  });

export const requiredDate = (label: string) =>
  optionalDate(label).transform((v, ctx) => {
    if (v === null) {
      ctx.addIssue({ code: "custom", message: `Chọn ${label.toLowerCase()}.` });
      return z.NEVER;
    }
    return v;
  });
