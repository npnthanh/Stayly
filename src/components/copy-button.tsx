"use client";

import { Check, Copy } from "lucide-react";
import { useEffect, useState } from "react";

/** Copies `text` and confirms in place; falls back to selecting it when the clipboard is blocked. */
export function CopyButton({
  text,
  children,
  copiedText = "Đã sao chép",
  className,
}: {
  text: string;
  children: React.ReactNode;
  copiedText?: string;
  className?: string;
}) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");

  useEffect(() => {
    if (state === "idle") return;
    const t = setTimeout(() => setState("idle"), 2000);
    return () => clearTimeout(t);
  }, [state]);

  const defaultStyle =
    state === "copied"
      ? "inline-flex h-9 items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 text-xs font-medium text-emerald-800 transition-all duration-150"
      : "inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#D8CEF2] bg-white px-3.5 text-xs font-medium text-[#2B244D] transition-all duration-150 hover:-translate-y-px hover:border-[#8DB9FD] hover:bg-[#EEF5FF] hover:shadow-[0_4px_12px_-6px_rgba(59,116,232,0.35)] active:translate-y-0 active:scale-[0.98]";

  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setState("copied");
        } catch {
          setState("failed");
        }
      }}
      className={className ?? defaultStyle}
    >
      {!className ? (
        state === "copied" ? (
          <Check className="size-3.5 text-emerald-600" strokeWidth={2.25} aria-hidden="true" />
        ) : (
          <Copy className="size-3.5 text-[#5E587A]" strokeWidth={1.75} aria-hidden="true" />
        )
      ) : null}
      <span aria-live="polite">{state === "copied" ? copiedText : state === "failed" ? "Không sao chép được" : children}</span>
    </button>
  );
}
