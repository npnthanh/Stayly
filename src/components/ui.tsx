import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { INVOICE_STATUS, type InvoiceStatus } from "@/lib/billing/labels";
import { CONTRACT_STATUS, type ContractStatus } from "@/lib/contracts/labels";
import { ROOM_STATUS, type RoomStatus } from "@/lib/properties/labels";
import { TENANT_STATUS, type TenantStatus } from "@/lib/workspace-status";

export function PageHeader({
  title,
  description,
  back,
  actions,
}: {
  title: ReactNode;
  description?: ReactNode;
  back?: { href: string; label: string };
  actions?: ReactNode;
}) {
  return (
    <header className="stayly-atmosphere mb-6 flex flex-col gap-3 rounded-2xl border border-[#D8CEF2] px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
      <div className="min-w-0">
        {back ? (
          <Link
            href={back.href}
            className="mb-1 inline-flex items-center gap-1.5 text-xs font-medium text-[#4C466B] transition-colors hover:text-[#1E1B3A]"
          >
            <ArrowLeft className="size-3.5" aria-hidden="true" />
            <span>{back.label}</span>
          </Link>
        ) : null}
        <h1 className="text-xl font-semibold tracking-[-0.02em] text-[#1E1B3A] sm:text-2xl">{title}</h1>
        {description ? <p className="mt-1 text-sm text-[#4C466B]">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2 sm:shrink-0">{actions}</div> : null}
    </header>
  );
}

export type ButtonVariant = "primary" | "secondary" | "sky" | "peach" | "ghost" | "danger";
export type ButtonSize = "xs" | "sm" | "md";

export function buttonClasses(variant: ButtonVariant = "primary", size: ButtonSize = "md") {
  const styles: Record<ButtonVariant, string> = {
    primary:
      "bg-[#2B244D] text-white shadow-[0_1px_2px_rgba(30,27,58,0.12)] hover:bg-[#1E173B] hover:-translate-y-px hover:shadow-[0_6px_16px_-6px_rgba(43,36,77,0.5)] active:translate-y-0 active:scale-[0.98]",
    secondary:
      "border border-[#D8CEF2] bg-white text-[#2B244D] hover:border-[#8DB9FD] hover:bg-[#EEF5FF] hover:text-[#1E1B3A] hover:-translate-y-px hover:shadow-[0_4px_12px_-6px_rgba(59,116,232,0.35)] active:translate-y-0 active:scale-[0.98]",
    sky:
      "border border-[#8DB9FD] bg-[#E5F0FF] text-[#1D4FA8] hover:border-[#5D9BFC] hover:bg-[#8DB9FD] hover:text-[#1E1B3A] hover:-translate-y-px hover:shadow-[0_5px_14px_-6px_rgba(59,116,232,0.55)] active:translate-y-0 active:scale-[0.98]",
    peach:
      "border border-[#F5B69E] bg-[#FDE6DC] text-[#8A3617] hover:border-[#E89B7E] hover:bg-[#F5B69E] hover:text-[#1E1B3A] hover:-translate-y-px hover:shadow-[0_5px_14px_-6px_rgba(232,155,126,0.65)] active:translate-y-0 active:scale-[0.98]",
    ghost:
      "border border-transparent text-[#4C466B] hover:border-[#DDD6F3] hover:bg-[#EDE8F8] hover:text-[#1E1B3A] active:scale-[0.98]",
    danger:
      "border border-red-200 bg-red-50/80 text-red-700 hover:border-red-600 hover:bg-red-600 hover:text-white hover:-translate-y-px hover:shadow-[0_4px_12px_-6px_rgba(220,38,38,0.45)] active:translate-y-0 active:scale-[0.98]",
  };
  const sizes: Record<ButtonSize, string> = {
    xs: "h-8 rounded-lg px-2.5 text-xs gap-1.5",
    sm: "h-9 rounded-xl px-3 text-xs gap-1.5",
    md: "min-h-10 rounded-xl px-4 py-2 text-sm gap-2",
  };
  return `inline-flex items-center justify-center font-medium transition-all duration-150 disabled:pointer-events-none disabled:opacity-60 ${sizes[size]} ${styles[variant]}`;
}

export function ButtonLink({
  href,
  children,
  variant = "primary",
  size = "md",
  className,
}: {
  href: string;
  children: ReactNode;
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
}) {
  return (
    <Link href={href} className={`${buttonClasses(variant, size)} ${className ?? ""}`}>
      {children}
    </Link>
  );
}

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-2xl border border-[#E4DDF5] bg-white ${className ?? ""}`}>{children}</section>;
}

const DOT_TONES = {
  emerald: "bg-emerald-600",
  sky: "bg-[#3B74E8]",
  amber: "bg-[#D97706]",
  red: "bg-red-600",
  zinc: "bg-[#8A83A8]",
} as const;

function dotColorFromTone(tone: string): string {
  if (tone.includes("emerald")) return DOT_TONES.emerald;
  if (tone.includes("sky") || tone.includes("8DB9FD")) return DOT_TONES.sky;
  if (tone.includes("amber") || tone.includes("F5B69E")) return DOT_TONES.amber;
  if (tone.includes("red")) return DOT_TONES.red;
  return DOT_TONES.zinc;
}

function QuietBadge({ label, tone }: { label: string; tone: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${tone}`}
    >
      <span className={`size-1.5 shrink-0 rounded-full ${dotColorFromTone(tone)}`} aria-hidden="true" />
      {label}
    </span>
  );
}

export function StatusBadge({ status }: { status: RoomStatus }) {
  const s = ROOM_STATUS[status];
  return <QuietBadge label={s.label} tone={s.tone} />;
}

export function ContractBadge({ status }: { status: ContractStatus }) {
  const s = CONTRACT_STATUS[status];
  return <QuietBadge label={s.label} tone={s.tone} />;
}

export function InvoiceBadge({ status }: { status: InvoiceStatus }) {
  const s = INVOICE_STATUS[status];
  return <QuietBadge label={s.label} tone={s.tone} />;
}

export function TenantBadge({ status }: { status: TenantStatus }) {
  const s = TENANT_STATUS[status];
  return <QuietBadge label={s.label} tone={s.tone} />;
}

/** Label/value rows for detail pages. */
export function InfoList({ items }: { items: { label: string; value: ReactNode }[] }) {
  return (
    <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
      {items.map((i) => (
        <div key={i.label} className="min-w-0">
          <dt className="text-xs font-medium text-[#6C668A]">{i.label}</dt>
          <dd className="mt-1 text-sm text-[#1E1B3A]">{i.value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function CardHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 rounded-t-2xl border-b border-[#E4DDF5] bg-[#EDE8F8]/55 px-5 py-3.5">
      <div className="min-w-0">
        <h2 className="text-sm font-semibold text-[#1E1B3A]">{title}</h2>
        {description ? <p className="mt-0.5 text-xs text-[#5E587A]">{description}</p> : null}
      </div>
      {actions ? <div className="flex shrink-0 items-center gap-2">{actions}</div> : null}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: ReactNode;
  title: string;
  description?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#D3C8EE] bg-white px-6 py-12 text-center">
      {icon ? (
        <div className="mb-3 flex size-12 items-center justify-center rounded-2xl bg-[#EDE8F8] text-[#2B244D]" aria-hidden="true">
          {icon}
        </div>
      ) : null}
      <h2 className="text-sm font-semibold text-[#1E1B3A]">{title}</h2>
      {description ? <p className="mt-1 max-w-md text-sm text-[#5E587A]">{description}</p> : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

export function PanelSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="flex flex-col gap-3" aria-hidden="true">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="h-14 animate-pulse rounded-2xl bg-[#EDE8F8]" />
      ))}
    </div>
  );
}
