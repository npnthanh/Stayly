"use client";

import { Calendar, ChevronLeft, ChevronRight, X } from "lucide-react";
import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
} from "react";
import { createPortal } from "react-dom";

const WEEKDAYS = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"] as const;
const MONTHS = [
  "Tháng 1",
  "Tháng 2",
  "Tháng 3",
  "Tháng 4",
  "Tháng 5",
  "Tháng 6",
  "Tháng 7",
  "Tháng 8",
  "Tháng 9",
  "Tháng 10",
  "Tháng 11",
  "Tháng 12",
] as const;

function parseIsoDate(iso: string | undefined | null): { y: number; m: number; d: number } | null {
  if (!iso) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
  if (!match) return null;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;
  return { y, m, d };
}

function toIso(y: number, m: number, d: number) {
  return `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

function formatVi(iso: string): string {
  const p = parseIsoDate(iso);
  if (!p) return "";
  return `${String(p.d).padStart(2, "0")}/${String(p.m).padStart(2, "0")}/${p.y}`;
}

function todayIsoLocal(): string {
  const now = new Date();
  return toIso(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

type PopoverPos = {
  top: number;
  left: number;
  placement: "bottom" | "top";
};

export type CustomDatePickerProps = {
  id?: string;
  name?: string;
  value?: string;
  defaultValue?: string;
  min?: string;
  max?: string;
  disabled?: boolean;
  required?: boolean;
  placeholder?: string;
  className?: string;
  "aria-invalid"?: boolean | "true" | "false";
  "aria-describedby"?: string;
  onChange?: (ev: ChangeEvent<HTMLInputElement>) => void;
  onValueChange?: (value: string) => void;
};

export function CustomDatePicker({
  id,
  name,
  value: controlledValue,
  defaultValue = "",
  min,
  max,
  disabled = false,
  required = false,
  placeholder = "dd/mm/yyyy",
  className,
  "aria-invalid": ariaInvalid,
  "aria-describedby": ariaDescribedBy,
  onChange,
  onValueChange,
}: CustomDatePickerProps) {
  const autoId = useId();
  const triggerId = id ?? autoId;
  const isControlled = controlledValue !== undefined;
  const [internalValue, setInternalValue] = useState(defaultValue);
  const currentValue = isControlled ? controlledValue : internalValue;

  const [open, setOpen] = useState(false);
  const [yearMode, setYearMode] = useState(false);
  const [pos, setPos] = useState<PopoverPos | null>(null);

  const initialParts = parseIsoDate(currentValue) ?? parseIsoDate(todayIsoLocal())!;
  const [viewYear, setViewYear] = useState(initialParts.y);
  const [viewMonth, setViewMonth] = useState(initialParts.m);

  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const hiddenInputRef = useRef<HTMLInputElement | null>(null);

  // Sync with parent form reset
  useEffect(() => {
    const form = hiddenInputRef.current?.form;
    if (!form) return;
    const onReset = () => {
      if (!isControlled) setInternalValue(defaultValue);
    };
    form.addEventListener("reset", onReset);
    return () => form.removeEventListener("reset", onReset);
  }, [isControlled, defaultValue]);

  const updatePos = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const popWidth = 296;
    const popHeight = 336;
    const gap = 6;
    const spaceBelow = window.innerHeight - rect.bottom - gap - 12;
    const spaceAbove = rect.top - gap - 12;
    const preferTop = spaceBelow < popHeight && spaceAbove > spaceBelow;
    const left = Math.min(Math.max(8, rect.left), Math.max(8, window.innerWidth - popWidth - 8));
    setPos({
      top: preferTop ? rect.top - gap : rect.bottom + gap,
      left,
      placement: preferTop ? "top" : "bottom",
    });
  }, []);

  useLayoutEffect(() => {
    if (!open) return;
    updatePos();
    const onChangeLayout = () => updatePos();
    window.addEventListener("resize", onChangeLayout);
    window.addEventListener("scroll", onChangeLayout, true);
    return () => {
      window.removeEventListener("resize", onChangeLayout);
      window.removeEventListener("scroll", onChangeLayout, true);
    };
  }, [open, updatePos]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (triggerRef.current?.contains(target)) return;
      if (popoverRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown, true);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown, true);
    };
  }, [open]);

  const toggleOpen = () => {
    if (disabled) return;
    setOpen((prev) => {
      if (prev) {
        setYearMode(false);
        return false;
      }
      const base = parseIsoDate(currentValue) ?? parseIsoDate(todayIsoLocal())!;
      setViewYear(base.y);
      setViewMonth(base.m);
      setYearMode(false);
      return true;
    });
  };

  const commit = (nextIso: string) => {
    if (!isControlled) setInternalValue(nextIso);
    onValueChange?.(nextIso);
    if (onChange) {
      const synthetic = {
        target: { value: nextIso, name: name ?? "" },
        currentTarget: { value: nextIso, name: name ?? "" },
      } as unknown as ChangeEvent<HTMLInputElement>;
      onChange(synthetic);
    }
    setOpen(false);
    setYearMode(false);
    triggerRef.current?.focus();
  };

  const isDisabledDay = (iso: string) => {
    if (min && iso < min) return true;
    if (max && iso > max) return true;
    return false;
  };

  const days = useMemo(() => {
    const first = new Date(viewYear, viewMonth - 1, 1);
    // Monday = 0 ... Sunday = 6
    const offset = (first.getDay() + 6) % 7;
    const daysInMonth = new Date(viewYear, viewMonth, 0).getDate();
    const prevMonthDays = new Date(viewYear, viewMonth - 1, 0).getDate();

    const cells: { iso: string; day: number; outside: boolean }[] = [];

    for (let i = offset - 1; i >= 0; i--) {
      const d = prevMonthDays - i;
      const py = viewMonth === 1 ? viewYear - 1 : viewYear;
      const pm = viewMonth === 1 ? 12 : viewMonth - 1;
      cells.push({ iso: toIso(py, pm, d), day: d, outside: true });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({ iso: toIso(viewYear, viewMonth, d), day: d, outside: false });
    }
    while (cells.length < 42) {
      const d = cells.length - (offset + daysInMonth) + 1;
      const ny = viewMonth === 12 ? viewYear + 1 : viewYear;
      const nm = viewMonth === 12 ? 1 : viewMonth + 1;
      cells.push({ iso: toIso(ny, nm, d), day: d, outside: true });
    }
    return cells;
  }, [viewYear, viewMonth]);

  const shiftMonth = (delta: number) => {
    let m = viewMonth + delta;
    let y = viewYear;
    if (m < 1) {
      m = 12;
      y -= 1;
    } else if (m > 12) {
      m = 1;
      y += 1;
    }
    setViewMonth(m);
    setViewYear(y);
  };

  const today = todayIsoLocal();
  const invalid = ariaInvalid === true || ariaInvalid === "true";
  const years = useMemo(() => {
    const start = Math.floor(viewYear / 12) * 12;
    return Array.from({ length: 12 }, (_, i) => start + i);
  }, [viewYear]);

  return (
    <div className="relative w-full">
      {name ? <input ref={hiddenInputRef} type="hidden" name={name} value={currentValue} disabled={disabled} /> : null}
      <button
        ref={triggerRef}
        id={triggerId}
        type="button"
        disabled={disabled}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-describedby={ariaDescribedBy}
        onClick={toggleOpen}
        className={`flex h-11 w-full items-center justify-between gap-2 rounded-xl border bg-white px-3.5 text-left text-base tabular-nums outline-none transition-all duration-150 sm:h-10 sm:text-sm ${
          disabled
            ? "cursor-not-allowed border-[#E4DDF5] bg-[#F5F2FC] text-[#6C668A]"
            : invalid
              ? "border-red-500 text-[#1E1B3A] focus:ring-3 focus:ring-red-500/15"
              : open
                ? "border-[#3B74E8] bg-white text-[#1E1B3A] ring-3 ring-[#8DB9FD]/35"
                : "border-[#DDD6F3] text-[#1E1B3A] hover:border-[#8DB9FD] hover:bg-[#FAF8FE] focus:border-[#3B74E8] focus:ring-3 focus:ring-[#8DB9FD]/30"
        } ${className ?? ""}`}
      >
        <span className={currentValue ? "font-medium text-[#1E1B3A]" : "text-[#8E87AA]"}>
          {currentValue ? formatVi(currentValue) : placeholder}
        </span>
        <Calendar
          className={`size-4 shrink-0 transition-colors duration-150 ${open ? "text-[#3B74E8]" : "text-[#6C668A]"}`}
          strokeWidth={1.85}
          aria-hidden="true"
        />
      </button>

      {open && pos && typeof document !== "undefined"
        ? createPortal(
            <div
              ref={popoverRef}
              role="dialog"
              aria-label="Chọn ngày"
              style={{
                position: "fixed",
                left: pos.left,
                width: 296,
                ...(pos.placement === "top"
                  ? { bottom: window.innerHeight - pos.top }
                  : { top: pos.top }),
              }}
              className="z-[80] overflow-hidden rounded-2xl border border-[#D8CEF2] bg-white shadow-[0_18px_40px_-12px_rgba(30,27,58,0.26)]"
            >
              {/* Header */}
              <div className="flex items-center justify-between border-b border-[#EDE8F8] bg-[#FAF8FE] px-3 py-2.5">
                <button
                  type="button"
                  onClick={() => (yearMode ? setViewYear((y) => y - 12) : shiftMonth(-1))}
                  aria-label={yearMode ? "12 năm trước" : "Tháng trước"}
                  className="flex size-8 items-center justify-center rounded-lg text-[#4C466B] transition-colors hover:bg-[#EDE8F8] hover:text-[#1E1B3A]"
                >
                  <ChevronLeft className="size-4" strokeWidth={2} />
                </button>
                <button
                  type="button"
                  onClick={() => setYearMode((v) => !v)}
                  className="rounded-lg px-2.5 py-1 text-sm font-semibold text-[#1E1B3A] transition-colors hover:bg-[#EDE8F8]"
                >
                  {yearMode ? `${years[0]} – ${years[years.length - 1]}` : `${MONTHS[viewMonth - 1]}, ${viewYear}`}
                </button>
                <button
                  type="button"
                  onClick={() => (yearMode ? setViewYear((y) => y + 12) : shiftMonth(1))}
                  aria-label={yearMode ? "12 năm sau" : "Tháng sau"}
                  className="flex size-8 items-center justify-center rounded-lg text-[#4C466B] transition-colors hover:bg-[#EDE8F8] hover:text-[#1E1B3A]"
                >
                  <ChevronRight className="size-4" strokeWidth={2} />
                </button>
              </div>

              {/* Body */}
              {yearMode ? (
                <div className="grid grid-cols-3 gap-1.5 p-3">
                  {years.map((y) => (
                    <button
                      key={y}
                      type="button"
                      onClick={() => {
                        setViewYear(y);
                        setYearMode(false);
                      }}
                      className={`h-9 rounded-xl text-sm font-medium tabular-nums transition-colors ${
                        y === viewYear
                          ? "bg-[#2B244D] text-white"
                          : "text-[#2B244D] hover:bg-[#EEF5FF] hover:text-[#1E1B3A]"
                      }`}
                    >
                      {y}
                    </button>
                  ))}
                </div>
              ) : (
                <div className="p-3">
                  <div className="mb-1.5 grid grid-cols-7 text-center text-[11px] font-semibold text-[#6C668A]">
                    {WEEKDAYS.map((w) => (
                      <span key={w} className="py-1">
                        {w}
                      </span>
                    ))}
                  </div>
                  <div className="grid grid-cols-7 gap-0.5">
                    {days.map((cell) => {
                      const selected = cell.iso === currentValue;
                      const isToday = cell.iso === today;
                      const off = isDisabledDay(cell.iso);
                      return (
                        <button
                          key={cell.iso}
                          type="button"
                          disabled={off}
                          onClick={() => !off && commit(cell.iso)}
                          className={`flex h-9 w-full items-center justify-center rounded-xl text-xs tabular-nums transition-all duration-100 ${
                            off
                              ? "cursor-not-allowed text-[#C5C0D6]"
                              : selected
                                ? "bg-[#2B244D] font-semibold text-white shadow-xs"
                                : isToday
                                  ? "border border-[#8DB9FD] bg-[#EEF5FF] font-semibold text-[#2557B7] hover:bg-[#8DB9FD]/40"
                                  : cell.outside
                                    ? "text-[#9B95B5] hover:bg-[#FAF8FE] hover:text-[#4C466B]"
                                    : "font-medium text-[#1E1B3A] hover:bg-[#EDE8F8]"
                          }`}
                        >
                          {cell.day}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Footer */}
              <div className="flex items-center justify-between border-t border-[#EDE8F8] bg-[#FAF8FE] px-3 py-2">
                {!required && currentValue ? (
                  <button
                    type="button"
                    onClick={() => commit("")}
                    className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-[#6C668A] transition-colors hover:bg-red-50 hover:text-red-700"
                  >
                    <X className="size-3.5" aria-hidden="true" />
                    <span>Xóa</span>
                  </button>
                ) : (
                  <span />
                )}
                <button
                  type="button"
                  disabled={isDisabledDay(today)}
                  onClick={() => !isDisabledDay(today) && commit(today)}
                  className="rounded-lg bg-[#E5F0FF] px-2.5 py-1 text-xs font-semibold text-[#1D4FA8] transition-colors hover:bg-[#8DB9FD] hover:text-[#1E1B3A] disabled:opacity-40"
                >
                  Hôm nay
                </button>
              </div>
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}
