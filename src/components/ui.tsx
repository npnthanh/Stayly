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
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {back ? (
          <Link href={back.href} className="text-sm text-zinc-500 hover:text-zinc-800">
            ← {back.label}
          </Link>
        ) : null}
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-900">{title}</h1>
        {description ? <p className="mt-1 text-zinc-600">{description}</p> : null}
      </div>
      {actions ? <div className="flex shrink-0 gap-2">{actions}</div> : null}
    </div>
  );
}

export function ButtonLink({
  href,
  children,
  variant = "primary",
}: {
  href: string;
  children: ReactNode;
  variant?: "primary" | "secondary";
}) {
  const styles =
    variant === "primary"
      ? "bg-emerald-700 text-white hover:bg-emerald-800"
      : "border border-zinc-300 bg-white text-zinc-800 hover:bg-zinc-50";
  return (
    <Link href={href} className={`inline-flex h-10 items-center rounded-lg px-4 text-sm font-medium ${styles}`}>
      {children}
    </Link>
  );
}

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-xl border border-zinc-200 bg-white ${className ?? ""}`}>{children}</section>;
}

export function StatusBadge({ status }: { status: RoomStatus }) {
  const s = ROOM_STATUS[status];
  return (
    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${s.tone}`}>
      {s.label}
    </span>
  );
}

export function ContractBadge({ status }: { status: ContractStatus }) {
  const s = CONTRACT_STATUS[status];
  return (
    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${s.tone}`}>
      {s.label}
    </span>
  );
}

export function InvoiceBadge({ status }: { status: InvoiceStatus }) {
  const s = INVOICE_STATUS[status];
  return (
    <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${s.tone}`}>
      {s.label}
    </span>
  );
}

export function TenantBadge({ status }: { status: TenantStatus }) {
  const s = TENANT_STATUS[status];
  return (
    <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${s.tone}`}>
      {s.label}
    </span>
  );
}

/** Label/value rows for detail pages. */
export function InfoList({ items }: { items: { label: string; value: ReactNode }[] }) {
  return (
    <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
      {items.map((i) => (
        <div key={i.label}>
          <dt className="text-sm text-zinc-500">{i.label}</dt>
          <dd className="mt-0.5 text-zinc-900">{i.value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function CardHeader({ title, description, actions }: { title: string; description?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-zinc-200 px-5 py-4">
      <div>
        <h2 className="font-semibold text-zinc-900">{title}</h2>
        {description ? <p className="mt-0.5 text-sm text-zinc-500">{description}</p> : null}
      </div>
      {actions}
    </div>
  );
}

export function PanelSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="flex flex-col gap-3" aria-hidden="true">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="h-14 animate-pulse rounded-xl bg-zinc-100" />
      ))}
    </div>
  );
}
