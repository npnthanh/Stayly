"use client";

import { X } from "lucide-react";
import {
  createContext,
  useActionState,
  useCallback,
  useContext,
  useEffect,
  useId,
  useState,
  type ReactNode,
} from "react";
import type { FormState } from "@/app/actions/form-state";
import { useActionToast } from "./toast";
import { buttonClasses, type ButtonSize, type ButtonVariant } from "./ui";

const ModalCloseContext = createContext<(() => void) | null>(null);

/** Returns a close callback when rendered inside FormModal, or null on a standalone page. */
export function useModalClose() {
  return useContext(ModalCloseContext);
}

const WIDTHS = {
  md: "sm:max-w-lg",
  lg: "sm:max-w-xl",
  "2xl": "sm:max-w-2xl",
} as const;

export function FormModal({
  open,
  onClose,
  title,
  description,
  maxWidth = "lg",
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  maxWidth?: keyof typeof WIDTHS;
  children: ReactNode;
}) {
  const titleId = useId();

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4 print:hidden"
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-[#1E1B3A]/45 backdrop-blur-[2px] transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Dialog Sheet (Bottom sheet on mobile, centered card on sm+) */}
      <div
        className={`relative z-10 flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-2xl border border-[#DDD6F3] bg-white shadow-[0_24px_60px_-15px_rgba(30,27,58,0.32)] sm:max-h-[88dvh] sm:rounded-2xl ${WIDTHS[maxWidth]}`}
      >
        <div className="stayly-atmosphere flex items-start justify-between gap-4 border-b border-[#DDD6F3] px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <h2 id={titleId} className="text-base font-semibold tracking-[-0.015em] text-[#1E1B3A] sm:text-lg">
              {title}
            </h2>
            {description ? <p className="mt-0.5 text-xs text-[#4C466B] sm:text-sm">{description}</p> : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng biểu mẫu"
            className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-white/80 text-[#4C466B] ring-1 ring-[#DDD6F3] transition-all duration-150 hover:bg-white hover:text-[#1E1B3A] active:scale-95"
          >
            <X className="size-4" strokeWidth={2} />
          </button>
        </div>

        <ModalCloseContext.Provider value={onClose}>
          <div className="overflow-y-auto px-5 py-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:px-6">
            {children}
          </div>
        </ModalCloseContext.Provider>
      </div>
    </div>
  );
}

/** Button trigger that opens an in-place responsive FormModal without leaving the current page. */
export function FormModalButton({
  trigger,
  variant = "primary",
  size = "md",
  unstyled = false,
  className,
  title,
  description,
  maxWidth = "lg",
  children,
}: {
  trigger: ReactNode;
  variant?: ButtonVariant;
  size?: ButtonSize;
  unstyled?: boolean;
  className?: string;
  title: string;
  description?: string;
  maxWidth?: keyof typeof WIDTHS;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={unstyled ? className : `${buttonClasses(variant, size)} ${className ?? ""}`}
      >
        {trigger}
      </button>
      <FormModal open={open} onClose={close} title={title} description={description} maxWidth={maxWidth}>
        {children}
      </FormModal>
    </>
  );
}

/** Inline form button (e.g. Xóa / Chuyển đi / Bỏ khoản) that runs a Server Action and shows a Toast. */
export function InlineActionButton({
  action,
  children,
  pendingText = "Đang xử lý…",
  variant = "danger",
  size = "xs",
  className,
  confirm,
}: {
  action: () => Promise<FormState>;
  children: ReactNode;
  pendingText?: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
  confirm?: string;
}) {
  const [state, run, pending] = useActionState(async () => action(), null);
  useActionToast(state);

  return (
    <form
      action={run}
      onSubmit={(e) => {
        if (confirm && !window.confirm(confirm)) e.preventDefault();
      }}
      className="inline-flex"
    >
      <button type="submit" disabled={pending} className={`${buttonClasses(variant, size)} ${className ?? ""}`}>
        {pending ? pendingText : children}
      </button>
    </form>
  );
}
