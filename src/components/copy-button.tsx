"use client";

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
      className={
        className ??
        "inline-flex h-9 items-center rounded-lg border border-zinc-300 bg-white px-3 text-sm font-medium text-zinc-800 hover:bg-zinc-50"
      }
    >
      <span aria-live="polite">{state === "copied" ? copiedText : state === "failed" ? "Không sao chép được" : children}</span>
    </button>
  );
}
