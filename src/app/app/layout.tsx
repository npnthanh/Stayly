import { ChevronsUpDown, LogOut } from "lucide-react";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { logout } from "@/app/actions/auth";
import { requireWorkspaceForBilling as requireWorkspace } from "@/lib/auth/dal";
import { billingReminder } from "@/lib/subscription/queries";
import { AppShell } from "./app-shell";

const ROLE_LABEL: Record<string, string> = {
  owner: "Chủ trọ",
  manager: "Quản lý",
  staff: "Nhân viên",
};

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <AppShell
      workspaceSlot={
        <Suspense fallback={<div className="h-12 animate-pulse rounded-xl bg-[#EDE8F8]" />}>
          <WorkspaceSwitcher />
        </Suspense>
      }
      mobileWorkspaceSlot={
        <Suspense fallback={<div className="h-8 w-28 animate-pulse rounded-lg bg-[#EDE8F8]" />}>
          <MobileWorkspacePill />
        </Suspense>
      }
      accountSlot={
        <Suspense fallback={<div className="h-10 animate-pulse rounded-xl bg-[#EDE8F8]" />}>
          <AccountFooter />
        </Suspense>
      }
    >
      <Suspense fallback={null}>
        <BillingBanner />
      </Suspense>
      {children}
    </AppShell>
  );
}

async function WorkspaceSwitcher() {
  const { workspace } = await requireWorkspace();
  return (
    <Link
      href="/workspaces"
      title="Đổi hoặc tạo khu trọ khác"
      className="flex items-center justify-between gap-2 rounded-xl border border-[#DDD6F3] bg-white px-3 py-2 text-left transition-colors hover:border-[#8DB9FD] hover:bg-[#F5F9FF]"
    >
      <div className="min-w-0">
        <p className="truncate text-sm font-semibold text-[#1E1B3A]">{workspace.name}</p>
        <p className="truncate text-[11px] text-[#5E587A]">{ROLE_LABEL[workspace.role] ?? workspace.role}</p>
      </div>
      <ChevronsUpDown className="size-4 shrink-0 text-[#6C668A]" strokeWidth={1.75} aria-hidden="true" />
    </Link>
  );
}

async function MobileWorkspacePill() {
  const { workspace } = await requireWorkspace();
  return (
    <Link
      href="/workspaces"
      title="Đổi nhà trọ"
      className="inline-flex max-w-[165px] items-center gap-1 rounded-xl border border-[#DDD6F3] bg-[#EDE8F8]/70 px-2.5 py-1.5 text-xs font-medium text-[#2B244D] hover:bg-[#EDE8F8]"
    >
      <span className="truncate">{workspace.name}</span>
      <ChevronsUpDown className="size-3.5 shrink-0 text-[#6C668A]" aria-hidden="true" />
    </Link>
  );
}

async function AccountFooter() {
  const { session } = await requireWorkspace();
  const initials = session.user.fullName
    .trim()
    .split(/\s+/)
    .slice(-2)
    .map((s) => s[0]?.toUpperCase() ?? "")
    .join("");

  return (
    <div className="flex items-center justify-between gap-2">
      <div className="flex min-w-0 items-center gap-2.5">
        <span
          aria-hidden="true"
          className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[#F5B69E]/55 text-xs font-semibold text-[#2B244D]"
        >
          {initials || "ST"}
        </span>
        <div className="min-w-0">
          <p className="truncate text-xs font-semibold text-[#1E1B3A]">{session.user.fullName}</p>
          <p className="truncate text-[11px] text-[#6C668A]">{session.user.email}</p>
        </div>
      </div>
      <form action={logout}>
        <button
          type="submit"
          title="Đăng xuất"
          aria-label="Đăng xuất"
          className="flex size-8 items-center justify-center rounded-lg text-[#6C668A] transition-colors hover:bg-[#EDE8F8] hover:text-[#2B244D]"
        >
          <LogOut className="size-4" strokeWidth={1.75} />
        </button>
      </form>
    </div>
  );
}

/** Reminds about an ending trial or plan, on every page, until it is renewed. */
async function BillingBanner() {
  const { workspace } = await requireWorkspace();
  const text = await billingReminder(workspace.id);
  if (!text) return null;

  const owner = workspace.role === "owner";
  return (
    <div role="status" className="mb-4 flex flex-col gap-2 rounded-2xl border border-[#F5B69E] bg-[#FDE6DC] px-4 py-3 text-sm text-[#8A3617] sm:flex-row sm:items-center sm:justify-between">
      <span>{text}{owner ? "" : " Báo chủ trọ gia hạn."}</span>
      {owner ? (
        <Link href="/app/billing" className="shrink-0 font-semibold text-[#8A3617] underline underline-offset-2 hover:text-[#1E1B3A]">
          Gia hạn ngay
        </Link>
      ) : null}
    </div>
  );
}
