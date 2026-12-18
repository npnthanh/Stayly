"use client";

import { Calendar, ChevronLeft, ChevronRight } from "lucide-react";
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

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

function parseYm(ym: string | undefined | null): { y: number; m: number } | null {
  if (!ym) return null;
  const match = /^(\d{4})-(\d{2})$/.exec(ym.trim());
  if (!match) return null;
  const y = Number(match[1]);
  const m = Number(match[2]);
  if (m < 1 || m > 12) return null;
  return { y, m };
}

function toYm(y: number, m: number) {
  return `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}`;
}

function currentYmLocal(): string {
  const now = new Date();
  return toYm(now.getFullYear(), now.getMonth() + 1);
}

type PopoverPos = {
  top: number;
  left: number;
  placement: "bottom" | "top";
};

export function CustomMonthPicker({
  id,
  name,
  defaultValue,
  ariaLabel = "Chọn tháng",
  className,
}: {
  id?: string;
  name?: string;
  defaultValue: string;
  ariaLabel?: string;
  className?: string;
}) {
  const autoId = useId();
  const triggerId = id ?? autoId;

  const [value, setValue] = useState(defaultValue);
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<PopoverPos | null>(null);

  const initial = parseYm(value) ?? parseYm(currentYmLocal())!;
  const [viewYear, setViewYear] = useState(initial.y);

  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);

  const updatePos = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const popWidth = 272;
    const popHeight = 264;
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
    const onLayout = () => updatePos();
    window.addEventListener("resize", onLayout);
    window.addEventListener("scroll", onLayout, true);
    return () => {
      window.removeEventListener("resize", onLayout);
      window.removeEventListener("scroll", onLayout, true);
    };
  }, [open, updatePos]);

  // Outside click closes; clicking the trigger toggles cleanly via onClick.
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
    setOpen((prev) => {
      if (prev) return false;
      const parsed = parseYm(value) ?? parseYm(currentYmLocal())!;
      setViewYear(parsed.y);
      return true;
    });
  };

  const selectMonth = (y: number, m: number) => {
    setValue(toYm(y, m));
    setOpen(false);
    triggerRef.current?.focus();
  };

  const selected = parseYm(value);
  const nowParts = parseYm(currentYmLocal())!;

  return (
    <div className="relative">
      {name ? <input type="hidden" name={name} value={value} /> : null}
      <button
        ref={triggerRef}
        id={triggerId}
        type="button"
        aria-label={ariaLabel}
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={toggleOpen}
        className={`flex h-10 min-w-44 items-center justify-between gap-2.5 rounded-xl border bg-white px-3.5 text-sm font-medium tabular-nums outline-none transition-all duration-150 ${
          open
            ? "border-[#3B74E8] text-[#1E1B3A] ring-3 ring-[#8DB9FD]/35"
            : "border-[#DDD6F3] text-[#1E1B3A] hover:border-[#8DB9FD] hover:bg-[#FAF8FE] focus:border-[#3B74E8] focus:ring-3 focus:ring-[#8DB9FD]/30"
        } ${className ?? ""}`}
      >
        <span>{selected ? `Tháng ${selected.m}, ${selected.y}` : "Chọn tháng"}</span>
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
              aria-label="Chọn tháng và năm"
              style={{
                position: "fixed",
                left: pos.left,
                width: 272,
                ...(pos.placement === "top"
                  ? { bottom: window.innerHeight - pos.top }
                  : { top: pos.top }),
              }}
              className="z-[80] overflow-hidden rounded-2xl border border-[#D8CEF2] bg-white shadow-[0_18px_40px_-12px_rgba(30,27,58,0.26)]"
            >
              {/* Year header */}
              <div className="flex items-center justify-between border-b border-[#EDE8F8] bg-[#FAF8FE] px-3 py-2.5">
                <button
                  type="button"
                  onClick={() => setViewYear((y) => y - 1)}
                  aria-label="Năm trước"
                  className="flex size-8 items-center justify-center rounded-lg text-[#4C466B] transition-colors hover:bg-[#EDE8F8] hover:text-[#1E1B3A]"
                >
                  <ChevronLeft className="size-4" strokeWidth={2} />
                </button>
                <span className="text-sm font-semibold tabular-nums text-[#1E1B3A]">Năm {viewYear}</span>
                <button
                  type="button"
                  onClick={() => setViewYear((y) => y + 1)}
                  aria-label="Năm sau"
                  className="flex size-8 items-center justify-center rounded-lg text-[#4C466B] transition-colors hover:bg-[#EDE8F8] hover:text-[#1E1B3A]"
                >
                  <ChevronRight className="size-4" strokeWidth={2} />
                </button>
              </div>

              {/* 12 Months grid */}
              <div className="grid grid-cols-3 gap-1.5 p-3">
                {MONTHS.map((label, idx) => {
                  const m = idx + 1;
                  const isSelected = selected?.y === viewYear && selected?.m === m;
                  const isCurrent = nowParts.y === viewYear && nowParts.m === m;
                  return (
                    <button
                      key={m}
                      type="button"
                      onClick={() => selectMonth(viewYear, m)}
                      className={`h-9 rounded-xl text-xs font-medium transition-all duration-100 ${
                        isSelected
                          ? "bg-[#2B244D] font-semibold text-white shadow-xs"
                          : isCurrent
                            ? "border border-[#8DB9FD] bg-[#EEF5FF] font-semibold text-[#2557B7] hover:bg-[#8DB9FD]/40"
                            : "text-[#2B244D] hover:bg-[#EDE8F8] hover:text-[#1E1B3A]"
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>

              {/* Footer */}
              <div className="flex items-center justify-end border-t border-[#EDE8F8] bg-[#FAF8FE] px-3 py-2">
                <button
                  type="button"
                  onClick={() => selectMonth(nowParts.y, nowParts.m)}
                  className="rounded-lg bg-[#E5F0FF] px-2.5 py-1 text-xs font-semibold text-[#1D4FA8] transition-colors hover:bg-[#8DB9FD] hover:text-[#1E1B3A]"
                >
                  Tháng này
                </button>
              </div>
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}
