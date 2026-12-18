"use client";

import { Check, ChevronDown, Search } from "lucide-react";
import {
  Children,
  Fragment,
  isValidElement,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type ReactElement,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";

export type SelectOptionItem = {
  value: string;
  label: string;
  disabled?: boolean;
};

type ParsedEntry =
  | { kind: "option"; option: SelectOptionItem }
  | { kind: "group"; label: string; options: SelectOptionItem[] };

function textOf(node: ReactNode): string {
  if (node == null || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textOf).join("");
  if (isValidElement<{ children?: ReactNode }>(node)) return textOf(node.props.children);
  return "";
}

function parseEntries(children: ReactNode): ParsedEntry[] {
  const entries: ParsedEntry[] = [];

  const visit = (nodes: ReactNode) => {
    Children.forEach(nodes, (child) => {
      if (!isValidElement(child)) return;
      if (child.type === Fragment) {
        visit((child as ReactElement<{ children?: ReactNode }>).props.children);
        return;
      }
      if (child.type === "option") {
        const props = (child as ReactElement<{ value?: string | number; disabled?: boolean; children?: ReactNode }>).props;
        const label = textOf(props.children).trim();
        const value = props.value !== undefined ? String(props.value) : label;
        entries.push({ kind: "option", option: { value, label, disabled: Boolean(props.disabled) } });
        return;
      }
      if (child.type === "optgroup") {
        const props = (child as ReactElement<{ label?: string; disabled?: boolean; children?: ReactNode }>).props;
        const groupOptions: SelectOptionItem[] = [];
        Children.forEach(props.children, (opt) => {
          if (!isValidElement(opt) || opt.type !== "option") return;
          const op = (opt as ReactElement<{ value?: string | number; disabled?: boolean; children?: ReactNode }>).props;
          const label = textOf(op.children).trim();
          const value = op.value !== undefined ? String(op.value) : label;
          groupOptions.push({ value, label, disabled: Boolean(props.disabled || op.disabled) });
        });
        entries.push({ kind: "group", label: props.label ?? "", options: groupOptions });
      }
    });
  };

  visit(children);
  return entries;
}

type MenuPos = {
  top: number;
  left: number;
  width: number;
  maxHeight: number;
  placement: "bottom" | "top";
};

export type CustomSelectProps = {
  id?: string;
  name?: string;
  value?: string;
  defaultValue?: string;
  disabled?: boolean;
  required?: boolean;
  placeholder?: string;
  className?: string;
  "aria-invalid"?: boolean | "true" | "false";
  "aria-describedby"?: string;
  "aria-label"?: string;
  onChange?: (ev: ChangeEvent<HTMLSelectElement>) => void;
  onValueChange?: (value: string) => void;
  children?: ReactNode;
  options?: SelectOptionItem[];
  searchable?: boolean;
};

export function CustomSelect({
  id,
  name,
  value: controlledValue,
  defaultValue,
  disabled = false,
  placeholder = "— Chọn —",
  className,
  "aria-invalid": ariaInvalid,
  "aria-describedby": ariaDescribedBy,
  "aria-label": ariaLabel,
  onChange,
  onValueChange,
  children,
  options: directOptions,
  searchable,
}: CustomSelectProps) {
  const autoId = useId();
  const triggerId = id ?? autoId;
  const listboxId = `${triggerId}-listbox`;

  const entries = useMemo<ParsedEntry[]>(() => {
    if (directOptions) return directOptions.map((option) => ({ kind: "option", option }));
    return parseEntries(children);
  }, [directOptions, children]);

  const flatOptions = useMemo<SelectOptionItem[]>(() => {
    const list: SelectOptionItem[] = [];
    for (const entry of entries) {
      if (entry.kind === "option") list.push(entry.option);
      else list.push(...entry.options);
    }
    return list;
  }, [entries]);

  const fallbackInitial = useMemo(() => {
    if (defaultValue !== undefined) return String(defaultValue);
    return flatOptions[0]?.value ?? "";
  }, [defaultValue, flatOptions]);

  const isControlled = controlledValue !== undefined;
  const [internalValue, setInternalValue] = useState<string>(fallbackInitial);
  const currentValue = isControlled ? String(controlledValue) : internalValue;

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState<number>(-1);
  const [menuPos, setMenuPos] = useState<MenuPos | null>(null);

  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const hiddenRef = useRef<HTMLInputElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const showSearch = searchable ?? flatOptions.length > 10;

  const filteredEntries = useMemo<ParsedEntry[]>(() => {
    const q = query.trim().toLowerCase();
    if (!q) return entries;
    const out: ParsedEntry[] = [];
    for (const entry of entries) {
      if (entry.kind === "option") {
        if (entry.option.label.toLowerCase().includes(q)) out.push(entry);
      } else {
        const groupMatch = entry.label.toLowerCase().includes(q);
        const matched = groupMatch
          ? entry.options
          : entry.options.filter((o) => o.label.toLowerCase().includes(q));
        if (matched.length > 0) out.push({ kind: "group", label: entry.label, options: matched });
      }
    }
    return out;
  }, [entries, query]);

  const visibleOptions = useMemo<SelectOptionItem[]>(() => {
    const list: SelectOptionItem[] = [];
    for (const entry of filteredEntries) {
      if (entry.kind === "option") list.push(entry.option);
      else list.push(...entry.options);
    }
    return list;
  }, [filteredEntries]);

  const selectedOption = flatOptions.find((o) => o.value === currentValue);
  const isPlaceholder = !selectedOption || selectedOption.value === "";

  // Sync with parent form reset (e.g., React useActionState resets)
  useEffect(() => {
    const form = hiddenRef.current?.form;
    if (!form) return;
    const onReset = () => {
      if (!isControlled) setInternalValue(fallbackInitial);
    };
    form.addEventListener("reset", onReset);
    return () => form.removeEventListener("reset", onReset);
  }, [isControlled, fallbackInitial]);

  const updatePosition = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const gap = 6;
    const spaceBelow = window.innerHeight - rect.bottom - gap - 12;
    const spaceAbove = rect.top - gap - 12;
    const preferTop = spaceBelow < 220 && spaceAbove > spaceBelow;
    const maxHeight = Math.max(140, Math.min(300, preferTop ? spaceAbove : spaceBelow));
    const width = Math.max(rect.width, 180);
    const maxLeft = Math.max(8, window.innerWidth - width - 8);
    const left = Math.min(Math.max(8, rect.left), maxLeft);
    setMenuPos({
      top: preferTop ? rect.top - gap : rect.bottom + gap,
      left,
      width: Math.min(width, window.innerWidth - 16),
      maxHeight,
      placement: preferTop ? "top" : "bottom",
    });
  }, []);

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
    const onScrollOrResize = () => updatePosition();
    window.addEventListener("resize", onScrollOrResize);
    window.addEventListener("scroll", onScrollOrResize, true);
    return () => {
      window.removeEventListener("resize", onScrollOrResize);
      window.removeEventListener("scroll", onScrollOrResize, true);
    };
  }, [open, updatePosition]);

  // Close when clicking outside trigger AND outside popover menu.
  // Clicking the trigger itself is handled purely by trigger onClick -> toggles open/close cleanly.
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (triggerRef.current?.contains(target)) return;
      if (menuRef.current?.contains(target)) return;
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

  // Focus search input when opening searchable dropdown, and reset query on close
  useEffect(() => {
    if (open && showSearch) {
      window.requestAnimationFrame(() => searchRef.current?.focus());
    }
  }, [open, showSearch]);

  const toggleOpen = () => {
    if (disabled) return;
    setOpen((prev) => {
      if (prev) {
        setQuery("");
        return false;
      }
      setQuery("");
      const idx = flatOptions.findIndex((o) => o.value === currentValue && !o.disabled);
      setActiveIndex(idx >= 0 ? idx : 0);
      return true;
    });
  };

  const commitValue = (nextVal: string) => {
    if (!isControlled) setInternalValue(nextVal);
    onValueChange?.(nextVal);
    if (onChange) {
      const synthetic = {
        target: { value: nextVal, name: name ?? "" },
        currentTarget: { value: nextVal, name: name ?? "" },
      } as unknown as ChangeEvent<HTMLSelectElement>;
      onChange(synthetic);
    }
    setOpen(false);
    setQuery("");
    triggerRef.current?.focus();
  };

  const moveActive = (delta: number) => {
    if (visibleOptions.length === 0) return;
    let next = activeIndex;
    for (let i = 0; i < visibleOptions.length; i++) {
      next = (next + delta + visibleOptions.length) % visibleOptions.length;
      if (!visibleOptions[next].disabled) {
        setActiveIndex(next);
        return;
      }
    }
  };

  const onTriggerKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) {
        toggleOpen();
      } else {
        moveActive(e.key === "ArrowDown" ? 1 : -1);
      }
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      if (open && activeIndex >= 0 && visibleOptions[activeIndex] && !visibleOptions[activeIndex].disabled) {
        commitValue(visibleOptions[activeIndex].value);
      } else {
        toggleOpen();
      }
    }
  };

  const invalid = ariaInvalid === true || ariaInvalid === "true";

  const renderOption = (opt: SelectOptionItem, flatIdx: number) => {
    const selected = opt.value === currentValue;
    const highlighted = flatIdx === activeIndex;
    return (
      <button
        key={`${opt.value}-${flatIdx}`}
        type="button"
        role="option"
        aria-selected={selected}
        disabled={opt.disabled}
        onMouseEnter={() => setActiveIndex(flatIdx)}
        onClick={() => !opt.disabled && commitValue(opt.value)}
        className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-sm transition-colors duration-100 ${
          opt.disabled
            ? "cursor-not-allowed text-[#9B95B5] opacity-60"
            : selected
              ? "bg-[#EDE8F8] font-semibold text-[#1E1B3A]"
              : highlighted
                ? "bg-[#EEF5FF] text-[#1E1B3A]"
                : "text-[#2B244D] hover:bg-[#EEF5FF] hover:text-[#1E1B3A]"
        }`}
      >
        <span className="min-w-0 flex-1 truncate">{opt.label}</span>
        {selected ? <Check className="size-4 shrink-0 text-[#3B74E8]" strokeWidth={2.25} aria-hidden="true" /> : null}
      </button>
    );
  };

  let runningIndex = 0;

  return (
    <div className="relative w-full">
      {name ? <input ref={hiddenRef} type="hidden" name={name} value={currentValue} disabled={disabled} /> : null}
      <button
        ref={triggerRef}
        id={triggerId}
        type="button"
        role="combobox"
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-controls={open ? listboxId : undefined}
        aria-invalid={invalid ? true : undefined}
        aria-describedby={ariaDescribedBy}
        aria-label={ariaLabel}
        disabled={disabled}
        onClick={toggleOpen}
        onKeyDown={onTriggerKeyDown}
        className={`flex h-11 w-full items-center justify-between gap-2 rounded-xl border bg-white px-3.5 text-left text-base outline-none transition-all duration-150 sm:h-10 sm:text-sm ${
          disabled
            ? "cursor-not-allowed border-[#E4DDF5] bg-[#F5F2FC] text-[#6C668A]"
            : invalid
              ? "border-red-500 text-[#1E1B3A] focus:ring-3 focus:ring-red-500/15"
              : open
                ? "border-[#3B74E8] bg-white text-[#1E1B3A] ring-3 ring-[#8DB9FD]/35"
                : "border-[#DDD6F3] text-[#1E1B3A] hover:border-[#8DB9FD] hover:bg-[#FAF8FE] focus:border-[#3B74E8] focus:ring-3 focus:ring-[#8DB9FD]/30"
        } ${className ?? ""}`}
      >
        <span className={`min-w-0 flex-1 truncate ${isPlaceholder ? "text-[#6C668A]" : "font-medium text-[#1E1B3A]"}`}>
          {selectedOption ? selectedOption.label : placeholder}
        </span>
        <ChevronDown
          className={`size-4 shrink-0 transition-transform duration-150 ${
            open ? "rotate-180 text-[#3B74E8]" : "text-[#6C668A]"
          }`}
          strokeWidth={2}
          aria-hidden="true"
        />
      </button>

      {open && menuPos && typeof document !== "undefined"
        ? createPortal(
            <div
              ref={menuRef}
              id={listboxId}
              role="listbox"
              style={{
                position: "fixed",
                left: menuPos.left,
                width: menuPos.width,
                ...(menuPos.placement === "top"
                  ? { bottom: window.innerHeight - menuPos.top }
                  : { top: menuPos.top }),
              }}
              className="z-[80] flex flex-col overflow-hidden rounded-2xl border border-[#D8CEF2] bg-white shadow-[0_18px_40px_-12px_rgba(30,27,58,0.26)]"
            >
              {showSearch ? (
                <div className="border-b border-[#EDE8F8] bg-[#FAF8FE] p-2">
                  <div className="relative">
                    <Search
                      className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-[#8A83A8]"
                      aria-hidden="true"
                    />
                    <input
                      ref={searchRef}
                      type="text"
                      value={query}
                      onChange={(e) => {
                        setQuery(e.target.value);
                        setActiveIndex(0);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "ArrowDown") {
                          e.preventDefault();
                          moveActive(1);
                        } else if (e.key === "ArrowUp") {
                          e.preventDefault();
                          moveActive(-1);
                        } else if (e.key === "Enter") {
                          e.preventDefault();
                          if (activeIndex >= 0 && visibleOptions[activeIndex] && !visibleOptions[activeIndex].disabled) {
                            commitValue(visibleOptions[activeIndex].value);
                          }
                        }
                      }}
                      placeholder="Tìm nhanh…"
                      className="h-8 w-full rounded-lg border border-[#DDD6F3] bg-white pr-2.5 pl-8 text-xs text-[#1E1B3A] placeholder:text-[#8E87AA] outline-none focus:border-[#3B74E8] focus:ring-2 focus:ring-[#8DB9FD]/30"
                    />
                  </div>
                </div>
              ) : null}
              <div style={{ maxHeight: menuPos.maxHeight }} className="overflow-y-auto p-1.5">
                {filteredEntries.length === 0 ? (
                  <p className="px-3 py-4 text-center text-xs text-[#6C668A]">Không tìm thấy lựa chọn phù hợp.</p>
                ) : (
                  filteredEntries.map((entry, idx) => {
                    if (entry.kind === "option") {
                      const optEl = renderOption(entry.option, runningIndex);
                      runningIndex += 1;
                      return optEl;
                    }
                    return (
                      <div key={`grp-${entry.label}-${idx}`} className={idx > 0 ? "mt-1.5 border-t border-[#F0ECFA] pt-1.5" : ""}>
                        <div className="px-3 py-1.5 text-[11px] font-semibold tracking-wide text-[#5E587A] uppercase">
                          {entry.label}
                        </div>
                        <div className="flex flex-col gap-0.5">
                          {entry.options.map((o) => {
                            const optEl = renderOption(o, runningIndex);
                            runningIndex += 1;
                            return optEl;
                          })}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}
