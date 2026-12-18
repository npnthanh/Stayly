"use client";

import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

export type ToastTone = "success" | "error" | "info";

type ToastItem = {
  id: number;
  tone: ToastTone;
  message: string;
};

type Listener = (item: ToastItem) => void;

const listeners = new Set<Listener>();
let seq = 1;

function emit(tone: ToastTone, message: string) {
  const trimmed = message.trim();
  if (!trimmed) return;
  const item: ToastItem = { id: seq++, tone, message: trimmed };
  for (const fn of listeners) fn(item);
}

export const notify = {
  success: (message: string) => emit("success", message),
  error: (message: string) => emit("error", message),
  info: (message: string) => emit("info", message),
};

/**
 * Watches a React useActionState result and fires a Toast once per new server response.
 * When `onSuccess` is provided (e.g. closing a modal), it runs right after a success message.
 * If the server returned `redirectTo`, navigates client-side so the toast stays visible.
 */
export function useActionToast<
  T extends { message?: string; error?: string; redirectTo?: string } | null | undefined,
>(state: T, onSuccess?: () => void) {
  const router = useRouter();
  const seenRef = useRef<T | undefined>(undefined);
  const onSuccessRef = useRef(onSuccess);
  useEffect(() => {
    onSuccessRef.current = onSuccess;
  }, [onSuccess]);

  useEffect(() => {
    if (!state || state === seenRef.current) return;
    seenRef.current = state;
    if (state.error) {
      notify.error(state.error);
    } else if (state.message) {
      notify.success(state.message);
      onSuccessRef.current?.();
      if (state.redirectTo) {
        router.push(state.redirectTo);
      }
    }
  }, [state, router]);
}

export function Toaster() {
  const [items, setItems] = useState<ToastItem[]>([]);

  useEffect(() => {
    const onToast: Listener = (item) => {
      setItems((prev) => [...prev.slice(-3), item]);
      window.setTimeout(() => {
        setItems((prev) => prev.filter((t) => t.id !== item.id));
      }, 4200);
    };
    listeners.add(onToast);
    return () => {
      listeners.delete(onToast);
    };
  }, []);

  if (items.length === 0) return null;

  return (
    <div
      aria-live="polite"
      aria-label="Thông báo"
      className="pointer-events-none fixed inset-x-3 top-4 z-[100] flex flex-col gap-2 sm:left-auto sm:right-5 sm:w-[380px] print:hidden"
    >
      {items.map((t) => {
        const tone =
          t.tone === "error"
            ? {
                wrap: "border-red-200 bg-white text-[#1E1B3A]",
                badge: "bg-red-50 text-red-600",
                Icon: AlertCircle,
              }
            : t.tone === "info"
              ? {
                  wrap: "border-[#8DB9FD] bg-white text-[#1E1B3A]",
                  badge: "bg-[#EEF5FF] text-[#3B74E8]",
                  Icon: Info,
                }
              : {
                  wrap: "border-emerald-200 bg-white text-[#1E1B3A]",
                  badge: "bg-emerald-50 text-emerald-600",
                  Icon: CheckCircle2,
                };
        const Icon = tone.Icon;
        return (
          <div
            key={t.id}
            role={t.tone === "error" ? "alert" : "status"}
            className={`pointer-events-auto flex items-start gap-3 rounded-2xl border p-3.5 shadow-[0_12px_28px_-10px_rgba(30,27,58,0.22)] transition-all ${tone.wrap}`}
          >
            <span className={`mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-xl ${tone.badge}`} aria-hidden="true">
              <Icon className="size-4" strokeWidth={2} />
            </span>
            <p className="min-w-0 flex-1 pt-1 text-sm font-medium leading-snug text-[#1E1B3A]">{t.message}</p>
            <button
              type="button"
              onClick={() => setItems((prev) => prev.filter((x) => x.id !== t.id))}
              aria-label="Đóng thông báo"
              className="flex size-7 shrink-0 items-center justify-center rounded-lg text-[#8A83A8] transition-colors hover:bg-[#EDE8F8] hover:text-[#1E1B3A]"
            >
              <X className="size-4" strokeWidth={1.75} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
